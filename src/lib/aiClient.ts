import {
  AttachmentMeta,
  ExamBlueprint,
  ExamPaper,
  ModelInfo,
  PaperSection,
  PastPaperAnalysis,
  ProviderId,
  QuestionAttempt,
  SectionBlueprint,
} from "./types";
import { PROVIDERS } from "./providers";
import {
  buildCheckingPrompt,
  buildGenerationPrompt,
  buildPastPaperAnalysisPrompt,
  buildSectionMutationPrompt,
  parseCheckingReply,
  parseGeneratedPaperReply,
  parsePastPaperAnalysisReply,
  parseSectionMutationReply,
} from "./promptBuilder";
import { blobToBase64 } from "./media";
import { loadBlob } from "./storage";

interface BinaryAttachment {
  mimeType: string;
  base64: string;
  name: string;
}

export async function fetchProviderModels(
  provider: ProviderId,
  apiKey: string
): Promise<{ models: ModelInfo[]; live: boolean; warning?: string }> {
  const key = apiKey.trim();
  if (!key) {
    return {
      models: PROVIDERS[provider].fallbackModels,
      live: false,
      warning: "Enter an API key to fetch live models from the provider.",
    };
  }

  try {
    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { data?: Array<{ id: string }> };
      const filtered = (data.data ?? [])
        .map((m) => m.id)
        .filter((id) =>
          /^(gpt-4|gpt-5|o1|o3|o4|chatgpt-4o)/i.test(id) &&
          !/(audio|realtime|transcribe|tts|whisper|embedding|moderation|instruct|image)/i.test(id)
        )
        .sort((a, b) => b.localeCompare(a))
        .slice(0, 28)
        .map((id) => ({ id, label: id, supportsVision: true, source: "live" as const }));

      if (filtered.length > 0) return { models: filtered, live: true };
      throw new Error("No chat models returned.");
    }

    if (provider === "gemini") {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        models?: Array<{
          name: string;
          displayName?: string;
          supportedGenerationMethods?: string[];
          inputTokenLimit?: number;
        }>;
      };
      const filtered = (data.models ?? [])
        .filter(
          (m) =>
            m.supportedGenerationMethods?.includes("generateContent") &&
            /gemini/i.test(m.name) &&
            !/(embedding|tts|imagen|aqa|veo)/i.test(m.name)
        )
        .map((m) => {
          const id = m.name.replace(/^models\//, "");
          return {
            id,
            label: m.displayName || id,
            contextWindow: m.inputTokenLimit,
            supportsVision: true,
            source: "live" as const,
          };
        })
        .sort((a, b) => b.id.localeCompare(a.id))
        .slice(0, 24);

      if (filtered.length > 0) return { models: filtered, live: true };
      throw new Error("No Gemini generation models returned.");
    }

    // Anthropic Claude
    const res = await fetch("https://api.anthropic.com/v1/models", {
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      data?: Array<{ id: string; display_name?: string }>;
    };
    const filtered = (data.data ?? [])
      .map((m) => ({
        id: m.id,
        label: m.display_name || m.id,
        supportsVision: true,
        source: "live" as const,
      }))
      .slice(0, 20);

    if (filtered.length > 0) return { models: filtered, live: true };
    throw new Error("No Claude models returned.");
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Request failed";
    return {
      models: PROVIDERS[provider].fallbackModels,
      live: false,
      warning: `Could not fetch live list (${msg}). Check your key or CORS access — showing curated defaults you can still pick.`,
    };
  }
}

async function callProvider(
  provider: ProviderId,
  apiKey: string,
  model: string,
  prompt: string,
  attachments: BinaryAttachment[] = []
): Promise<string> {
  const key = apiKey.trim();
  if (!key) throw new Error("Missing API key. Add it in Settings or Onboarding.");
  if (!model) throw new Error("No model selected. Pick one in Settings or Onboarding.");

  if (provider === "claude") {
    const content: Array<Record<string, unknown>> = [];
    for (const file of attachments) {
      if (file.mimeType === "application/pdf") {
        content.push({
          type: "document",
          source: { type: "base64", media_type: "application/pdf", data: file.base64 },
        });
      } else if (file.mimeType.startsWith("image/")) {
        content.push({
          type: "image",
          source: { type: "base64", media_type: file.mimeType, data: file.base64 },
        });
      }
    }
    content.push({ type: "text", text: prompt });

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        messages: [{ role: "user", content }],
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Claude API ${res.status}: ${detail.slice(0, 180) || res.statusText}`);
    }
    const json = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    return (json.content ?? [])
      .filter((c) => c.type === "text")
      .map((c) => c.text ?? "")
      .join("\n");
  }

  if (provider === "gemini") {
    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    for (const file of attachments) {
      parts.push({
        inlineData: {
          mimeType: file.mimeType,
          data: file.base64,
        },
      });
    }
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: {
            temperature: 0.55,
            responseMimeType: "application/json",
          },
        }),
      }
    );
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Gemini API ${res.status}: ${detail.slice(0, 180) || res.statusText}`);
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return (json.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("\n");
  }

  // OpenAI Chat Completions
  const content: Array<Record<string, unknown>> = [{ type: "text", text: prompt }];
  for (const file of attachments) {
    if (file.mimeType.startsWith("image/")) {
      content.push({
        type: "image_url",
        image_url: { url: `data:${file.mimeType};base64,${file.base64}` },
      });
    } else if (file.mimeType === "application/pdf") {
      content.push({
        type: "file",
        file: {
          filename: file.name,
          file_data: `data:application/pdf;base64,${file.base64}`,
        },
      });
    }
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content }],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`OpenAI API ${res.status}: ${detail.slice(0, 180) || res.statusText}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return json.choices?.[0]?.message?.content ?? "";
}

export async function generatePaperWithApi(params: {
  blueprint: ExamBlueprint;
  provider: ProviderId;
  apiKey: string;
  model: string;
  localFirstName?: string;
}): Promise<{ ok: true; paper: ExamPaper } | { ok: false; error: string }> {
  try {
    const attachments: BinaryAttachment[] = [];
    for (const meta of params.blueprint.attachments ?? []) {
      const blob = await loadBlob(meta.id);
      if (blob) {
        attachments.push({
          mimeType: meta.mimeType,
          base64: await blobToBase64(blob),
          name: meta.name,
        });
      }
    }

    const prompt = buildGenerationPrompt(params.blueprint, params.localFirstName, {
      provider: params.provider,
      mode: "api",
      model: params.model,
    });

    const reply = await callProvider(
      params.provider,
      params.apiKey,
      params.model,
      prompt,
      attachments
    );

    const parsed = parseGeneratedPaperReply(reply, {
      mode: "api",
      provider: params.provider,
      model: params.model,
    });

    if (!parsed.ok) return parsed;

    return {
      ok: true,
      paper: {
        ...parsed.paper,
        language: params.blueprint.language ?? parsed.paper.language ?? "en",
        authorType: "ai",
        origin: "generated",
        timeFormat: params.blueprint.timeFormat ?? parsed.paper.timeFormat,
        security: params.blueprint.security ?? parsed.paper.security,
        sourceBlueprint: {
          ...params.blueprint,
          attachments: params.blueprint.attachments,
        },
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Generation failed unexpectedly.",
    };
  }
}

export async function mutateSectionsWithApi(params: {
  instruction: string;
  sections: SectionBlueprint[];
  provider: ProviderId;
  apiKey: string;
  model: string;
  localFirstName?: string;
}): Promise<
  { ok: true; sections: SectionBlueprint[]; summary: string } | { ok: false; error: string }
> {
  try {
    const prompt = buildSectionMutationPrompt(
      params.instruction,
      params.sections,
      params.localFirstName
    );
    const reply = await callProvider(params.provider, params.apiKey, params.model, prompt);
    return parseSectionMutationReply(reply);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not update sections via AI.",
    };
  }
}

export async function checkSubjectiveWithApi(params: {
  paper: ExamPaper;
  answers: Record<string, QuestionAttempt>;
  questionIds: string[];
  provider: ProviderId;
  apiKey: string;
  model: string;
  localFirstName?: string;
}): Promise<
  | {
      ok: true;
      grades: Array<{ questionId: string; awarded: number; feedback: string }>;
    }
  | { ok: false; error: string }
> {
  try {
    const items: Array<{
      section: PaperSection;
      question: PaperSection["questions"][number];
      attempt?: QuestionAttempt;
      hasImage: boolean;
    }> = [];
    const attachments: BinaryAttachment[] = [];

    for (const sec of params.paper.sections) {
      for (const q of sec.questions) {
        if (!params.questionIds.includes(q.id)) continue;
        const attempt = params.answers[q.id];
        let hasImage = false;
        if (attempt?.solutionImageId) {
          const blob = await loadBlob(attempt.solutionImageId);
          if (blob) {
            hasImage = true;
            attachments.push({
              mimeType: blob.type || "image/jpeg",
              base64: await blobToBase64(blob),
              name: attempt.solutionImageName || `solution-${q.number}.jpg`,
            });
          }
        }
        items.push({ section: sec, question: q, attempt, hasImage });
      }
    }

    if (items.length === 0) {
      return { ok: false, error: "No pending answers to check." };
    }

    const prompt = buildCheckingPrompt(params.paper, items, params.localFirstName);
    const reply = await callProvider(
      params.provider,
      params.apiKey,
      params.model,
      prompt,
      attachments
    );
    return parseCheckingReply(reply);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "AI checking failed.",
    };
  }
}

export async function analyzePastPaperWithApi(params: {
  attachments: AttachmentMeta[];
  includeFullTranscription: boolean;
  userNotes?: string;
  provider: ProviderId;
  apiKey: string;
  model: string;
  localFirstName?: string;
}): Promise<{ ok: true; analysis: PastPaperAnalysis } | { ok: false; error: string }> {
  try {
    const binary: BinaryAttachment[] = [];
    for (const meta of params.attachments) {
      const blob = await loadBlob(meta.id);
      if (blob) {
        binary.push({
          mimeType: meta.mimeType,
          base64: await blobToBase64(blob),
          name: meta.name,
        });
      }
    }
    if (binary.length === 0) {
      return { ok: false, error: "Upload at least one past paper PDF or page photo first." };
    }

    const prompt = buildPastPaperAnalysisPrompt({
      provider: params.provider,
      mode: "api",
      model: params.model,
      includeFullTranscription: params.includeFullTranscription,
      userNotes: params.userNotes,
      localFirstName: params.localFirstName,
    });

    const reply = await callProvider(
      params.provider,
      params.apiKey,
      params.model,
      prompt,
      binary
    );

    return parsePastPaperAnalysisReply(reply, {
      mode: "api",
      provider: params.provider,
      model: params.model,
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not analyze past paper.",
    };
  }
}
