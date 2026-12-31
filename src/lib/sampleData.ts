import {
  ExamBlueprint,
  ExamPaper,
  PastPaperAnalysis,
  SectionBlueprint,
} from "./types";

export const DEFAULT_BLUEPRINT_ID = "draft_starter_main";

export const STARTER_SECTIONS: SectionBlueprint[] = [
  {
    id: "sec_a",
    title: "Section A — Conceptual MCQ",
    questionType: "mcq",
    questionCount: 4,
    marking: {
      correct: 2,
      incorrect: -0.5,
      skipped: 0,
      freeWrongAllowance: 1,
      label: "1 Grace Miss",
    },
    allowSolutionUpload: false,
    includeRubric: true,
    customPrompt: "Favor intuition and limiting cases over rote recall.",
  },
  {
    id: "sec_b",
    title: "Section B — Numerical & Box",
    questionType: "box_answer",
    questionCount: 2,
    marking: {
      correct: 4,
      incorrect: -1,
      skipped: 0,
      sectionFloor: 0,
    },
    allowSolutionUpload: false,
    includeRubric: true,
  },
  {
    id: "sec_c",
    title: "Section C — Proof & Diagram",
    questionType: "proof",
    questionCount: 1,
    marking: {
      correct: 5,
      incorrect: 0,
      skipped: 0,
      partialMode: "rubric",
      rubricCriteria: [
        { id: "rc_1", label: "Symmetry / diagram setup", points: 2 },
        { id: "rc_2", label: "Core derivation steps", points: 2 },
        { id: "rc_3", label: "Final vector / unit statement", points: 1 },
      ],
    },
    allowSolutionUpload: true,
    includeRubric: true,
  },
];

export function createStarterBlueprint(language: ExamBlueprint["language"] = "en"): ExamBlueprint {
  return {
    id: `draft_${Date.now().toString(36)}`,
    examName: "",
    topic: "",
    language,
    durationMinutes: 60,
    timeFormat: "mm:ss",
    instructions: "",
    chapters: [],
    syllabusNotes: "",
    difficultyPreset: "standard",
    difficultyMix: { easy: 25, medium: 50, hard: 20, hots: 5 },
    difficultyCustomPrompt: "",
    sections: [],
    finalCustomPrompt: "",
    attachments: [],
    referenceAttachments: [],
    security: {
      preventSelection: true,
      shieldOnBlur: true,
      watermark: true,
      blockPrintShortcut: false,
    },
    updatedAt: Date.now(),
  };
}

export function createExampleBlueprint(language: ExamBlueprint["language"] = "en"): ExamBlueprint {
  return {
    id: `draft_${Date.now().toString(36)}`,
    examName: "Electrostatics & Gauss's Law Mock",
    topic: "Physics — Electric Fields & Potential",
    language,
    durationMinutes: 45,
    timeFormat: "mm:ss",
    instructions: "Show clean units in numerical boxes. Diagrams are welcome for proof items.",
    chapters: [
      {
        id: "ch_1",
        chapter: "Electric Charges, Coulomb's Law & Superposition",
        referenceBook: "Griffiths — Introduction to Electrodynamics",
        whereToFind: "Ch. 2, §2.1–2.2 (pp. 59–74)",
        weightage: 40,
      },
      {
        id: "ch_2",
        chapter: "Gauss's Law & Electrostatic Potential",
        referenceBook: "H.C. Verma — Concepts of Physics Vol. 2",
        whereToFind: "Ch. 29–30 (Flux & Shell Theorem)",
        weightage: 60,
      },
    ],
    syllabusNotes: "Exclude multipole expansions and dielectric media for this mock.",
    difficultyPreset: "challenging",
    difficultyMix: { easy: 10, medium: 35, hard: 40, hots: 15 },
    difficultyCustomPrompt: "Test symmetry intuition and subtle sign traps without ugly arithmetic.",
    sections: STARTER_SECTIONS,
    finalCustomPrompt: "Include one encouraging note using <name> at the top and concise step-by-step rubrics.",
    attachments: [],
    referenceAttachments: [],
    updatedAt: Date.now(),
  };
}

export const BLUEPRINT_TEMPLATES: Array<{
  id: string;
  label: string;
  description: string;
  sections: SectionBlueprint[];
}> = [
  {
    id: "tpl_balanced",
    label: "Balanced Self-Study",
    description: "MCQ with 1 grace miss, Fill-in-Box, and rubric-checked Proof.",
    sections: [
      {
        id: "t1_a",
        title: "Section A — Conceptual MCQ",
        questionType: "mcq",
        questionCount: 4,
        marking: {
          correct: 2,
          incorrect: -0.5,
          skipped: 0,
          freeWrongAllowance: 1,
          label: "1 Grace Miss",
        },
        allowSolutionUpload: false,
        includeRubric: true,
      },
      {
        id: "t1_b",
        title: "Section B — Fill in the Box",
        questionType: "fill_blank",
        questionCount: 2,
        marking: { correct: 2, incorrect: 0, skipped: 0, partialMode: "proportional" },
        allowSolutionUpload: false,
        includeRubric: true,
      },
      {
        id: "t1_c",
        title: "Section C — Guided Proof",
        questionType: "proof",
        questionCount: 1,
        marking: {
          correct: 5,
          incorrect: 0,
          skipped: 0,
          partialMode: "rubric",
          rubricCriteria: [
            { id: "r1", label: "Setup & assumptions", points: 2 },
            { id: "r2", label: "Derivation", points: 2 },
            { id: "r3", label: "Conclusion", points: 1 },
          ],
        },
        allowSolutionUpload: true,
        includeRubric: true,
      },
    ],
  },
  {
    id: "tpl_jee",
    label: "Competitive Pattern",
    description: "MCQ (+3/−1), MSQ (+4/−2 partial), Integer Box (+4/0, floor 0).",
    sections: [
      {
        id: "t2_a",
        title: "Section A — Single Correct",
        questionType: "mcq",
        questionCount: 3,
        marking: { correct: 3, incorrect: -1, skipped: 0 },
        allowSolutionUpload: false,
        includeRubric: true,
      },
      {
        id: "t2_b",
        title: "Section B — One or More Correct",
        questionType: "msq",
        questionCount: 3,
        marking: {
          correct: 4,
          incorrect: -2,
          skipped: 0,
          partialMode: "per_item",
          partialUnit: 1,
          partialRule: "+1 per correct option if zero incorrect options chosen.",
        },
        allowSolutionUpload: false,
        includeRubric: true,
      },
      {
        id: "t2_c",
        title: "Section C — Numerical Value Box",
        questionType: "box_answer",
        questionCount: 3,
        marking: { correct: 4, incorrect: 0, skipped: 0, sectionFloor: 0 },
        allowSolutionUpload: false,
        includeRubric: true,
      },
    ],
  },
  {
    id: "tpl_university",
    label: "University Proof Exam",
    description: "One-line precision checks, short reasoning & photo-proof theorems.",
    sections: [
      {
        id: "t3_a",
        title: "Section A — One-Line Definitions",
        questionType: "one_line",
        questionCount: 3,
        marking: { correct: 2, incorrect: 0, skipped: 0 },
        allowSolutionUpload: false,
        includeRubric: true,
      },
      {
        id: "t3_b",
        title: "Section B — Short Derivations",
        questionType: "short",
        questionCount: 2,
        marking: { correct: 4, incorrect: 0, skipped: 0, partialMode: "rubric" },
        allowSolutionUpload: true,
        includeRubric: true,
      },
      {
        id: "t3_c",
        title: "Section C — Formal Proofs",
        questionType: "proof",
        questionCount: 2,
        marking: {
          correct: 8,
          incorrect: 0,
          skipped: 0,
          partialMode: "rubric",
          rubricCriteria: [
            { id: "u1", label: "Definitions & diagram", points: 2 },
            { id: "u2", label: "Main argument", points: 4 },
            { id: "u3", label: "Edge cases & QED", points: 2 },
          ],
        },
        allowSolutionUpload: true,
        includeRubric: true,
      },
    ],
  },
];

export const SAMPLE_DEMO_PAPER: ExamPaper = {
  version: 1,
  id: "paper_demo_calculus_physics",
  examName: "Foundations of Electrostatics & Calculus",
  topic: "Applied Physics & Analysis · Showcase Paper",
  durationMinutes: 35,
  greetingNote:
    "Welcome, <name>. Tag your confidence on each item, open hints whenever stuck, and check proofs step-by-step against the rubric or with AI.",
  generalInstructions: [
    "Every section follows its own customizable marking rule — open Studio anytime to build formulas, grace misses, floors, or custom bonuses.",
    "Section C includes both interactive rubric criteria checkboxes and an optional solution photo uploader for checking AI.",
    "Your name never left this device: the AI emitted a placeholder token and Vellum filled it in locally.",
  ],
  difficultyLabel: "Challenging",
  authorType: "ai",
  origin: "generated",
  timeFormat: "mm:ss",
  security: {
    preventSelection: true,
    shieldOnBlur: true,
    watermark: true,
    blockPrintShortcut: false,
  },
  generatedBy: {
    mode: "api",
    provider: "claude",
    model: "claude-sonnet-4-5",
    generatedAt: 1735600000000,
  },
  sections: [
    {
      id: "demo_sec_a",
      title: "Section A — Conceptual Choice (Custom Grace Rule)",
      instructions: "+2 correct · −0.5 wrong, with your first wrong answer forgiven automatically.",
      questionType: "mcq",
      timeLimitMinutes: 8,
      numberingStyle: "arabic",
      marking: {
        correct: 2,
        incorrect: -0.5,
        skipped: 0,
        freeWrongAllowance: 1,
        sectionFloor: 0,
        label: "1 Grace Miss",
      },
      allowSolutionUpload: false,
      questions: [
        {
          id: "dq_1",
          number: 1,
          type: "mcq",
          prompt:
            "A neutral conducting sphere contains an off-center spherical cavity holding a point charge $+q$. How is the induced charge distributed on the outer surface of the sphere?",
          options: [
            "A) Concentrated directly nearest to the cavity charge",
            "B) Uniformly distributed over the entire outer surface",
            "C) Zero everywhere on the outer surface",
            "D) Dipole pattern with net zero charge",
          ],
          correctAnswer: "B",
          hint: "Apply Gauss's law $\\oint \\vec{E}\\cdot d\\vec{A} = q_{\\text{enc}}/\\varepsilon_0$ inside the conductor.",
          solutionSteps:
            "Charge $-q$ sits non-uniformly on the cavity wall to cancel $\\vec{E}$ inside the conductor. The outer surface sees zero internal asymmetry and spreads $+q$ uniformly.",
          chapterTag: "Gauss's Law",
          difficulty: "medium",
        },
        {
          id: "dq_2",
          number: 2,
          type: "mcq",
          prompt:
            "Two infinite parallel planes carry uniform surface densities $+\\sigma$ and $-\\sigma$. What is $|\\vec{E}|$ in the exterior region beyond the positive plane?",
          options: [
            "A) $\\frac{\\sigma}{\\varepsilon_0}$",
            "B) $\\frac{\\sigma}{2\\varepsilon_0}$",
            "C) $0$",
            "D) $\\frac{2\\sigma}{\\varepsilon_0}$",
          ],
          correctAnswer: "C",
          hint: "Superpose the uniform fields created individually by each sheet.",
          solutionSteps:
            "Each plane creates a constant field of $\\frac{\\sigma}{2\\varepsilon_0}$ pointing oppositely outside the pair, canceling identically to $0$.",
          chapterTag: "Superposition",
          difficulty: "easy",
        },
      ],
    },
    {
      id: "demo_sec_b",
      title: "Section B — Multi-Select (One or More Options Is/Are Correct), Box & Fill",
      instructions: "MSQ: One or more options is/are correct. Partial credit: +1 per right pick if no wrong option chosen.",
      questionType: "msq",
      timeLimitMinutes: 12,
      numberingStyle: "arabic",
      marking: {
        correct: 4,
        incorrect: -1,
        skipped: 0,
        partialMode: "per_item",
        partialUnit: 1,
        partialRule: "+1 per correct option if zero incorrect options are chosen.",
      },
      allowSolutionUpload: false,
      questions: [
        {
          id: "dq_3",
          number: 3,
          type: "msq",
          prompt:
            "Which statements are strictly true for any static electrostatic field $\\vec{E}$ in free space?",
          options: [
            "A) Its closed line integral satisfies $\\oint \\vec{E}\\cdot d\\vec{\\ell} = 0$.",
            "B) Its curl satisfies $\\nabla \\times \\vec{E} = \\frac{\\rho}{\\varepsilon_0}\\hat{n}$.",
            "C) Shifting potential $V \\mapsto V + C$ leaves $\\vec{E} = -\\nabla V$ unchanged.",
            "D) Electric field lines form closed loops in charge-free regions.",
          ],
          correctAnswer: ["A", "C"],
          solutionSteps:
            "Electrostatic fields are conservative ($\\nabla \\times \\vec{E} = 0$, not $\\rho/\\varepsilon_0$), never form closed loops, and depend only on $-\\nabla V$ so adding a constant $C$ to $V$ leaves $\\vec{E}$ unchanged.",
          chapterTag: "Electrostatic Potential",
          difficulty: "medium",
        },
        {
          id: "dq_4",
          number: 4,
          type: "box_answer",
          prompt:
            "A point charge $q = 2 \\times 10^{-6}\\text{ C}$ sits at the center of a cube of edge $0.4\\text{ m}$. Calculate the flux $\\Phi_E$ through a SINGLE face (in $10^4\\text{ N}\\cdot\\text{m}^2/\\text{C}$, take $\\varepsilon_0 = 8.85 \\times 10^{-12}$).",
          correctAnswer: "3.77",
          acceptedAnswers: ["3.76", "3.77", "3.78"],
          numericTolerance: 0.05,
          hint: "Compute $\\Phi_{\\text{total}} = q/\\varepsilon_0$ and divide by $6$ symmetric faces.",
          solutionSteps:
            "$$\\Phi_{\\text{face}} = \\frac{q}{6\\varepsilon_0} = \\frac{2\\times 10^{-6}}{6(8.85\\times 10^{-12})} \\approx 3.77 \\times 10^4\\text{ N}\\cdot\\text{m}^2/\\text{C}$$",
          chapterTag: "Gauss's Law",
          difficulty: "hard",
        },
        {
          id: "dq_5",
          number: 5,
          type: "fill_blank",
          prompt:
            "In a conductor in electrostatic equilibrium, the net electric field inside the bulk material is ___ and the entire conductor forms an ___ surface.",
          blanksCount: 2,
          correctAnswer: ["zero", "equipotential"],
          solutionSteps:
            "Mobile charges rearrange until $\\vec{E} = 0$ everywhere inside, ensuring $V$ is constant throughout.",
          chapterTag: "Conductors",
          difficulty: "easy",
        },
        {
          id: "dq_6",
          number: 6,
          type: "one_line",
          prompt:
            "State in one crisp line why two distinct equipotential surfaces can never intersect.",
          correctAnswer: "Two different potentials at one point is impossible",
          acceptedAnswers: [
            "a point cannot have two different values of electric potential",
            "potential at a point is unique",
            "two values of potential at the same point",
          ],
          solutionSteps:
            "An intersection would assign two distinct scalar potential values to the exact same point in space, contradicting uniqueness of $V$.",
          chapterTag: "Electrostatic Potential",
          difficulty: "easy",
        },
      ],
    },
    {
      id: "demo_sec_c",
      title: "Section C — Short & Proof with Rubric Self-Check",
      instructions:
        "Tick rubric steps to self-grade immediately, or upload a solution photo for AI evaluation.",
      questionType: "proof",
      timeLimitMinutes: 15,
      numberingStyle: "roman_upper",
      marking: {
        correct: 5,
        incorrect: 0,
        skipped: 0,
        partialMode: "rubric",
      },
      allowSolutionUpload: true,
      questions: [
        {
          id: "dq_7",
          number: 7,
          type: "short",
          prompt:
            "Explain briefly why a hollow metallic Faraday cage blocks external static fields even when the shell is thin and irregularly shaped.",
          rubricCriteria: [
            { id: "c7_1", label: "Identifies free-charge redistribution on outer surface", points: 2 },
            { id: "c7_2", label: "Shows internal field cancels identically to zero", points: 2 },
            { id: "c7_3", label: "Notes independence from shell thickness/shape", points: 1 },
          ],
          solutionSteps:
            "External fields push free electrons on the outer surface until the induced field cancels the external field identically inside the conductor and cavity.",
          chapterTag: "Conductors",
          difficulty: "medium",
        },
        {
          id: "dq_8",
          number: 8,
          type: "proof",
          prompt:
            "Using Gauss's law, analyze an infinite straight line of uniform linear charge density $\\lambda$:",
          subParts: [
            {
              id: "sp_8_i",
              label: "(i)",
              prompt: "State the symmetry argument and define the coaxial Gaussian surface of radius $r$ and length $L$.",
              marks: 2,
              solution: "By translational and azimuthal symmetry, $\\vec{E} = E(r)\\hat{r}$. Use a coaxial cylinder of radius $r$, length $L$.",
            },
            {
              id: "sp_8_ii",
              label: "(ii)",
              prompt: "Prove that $$\\vec{E}(r) = \\frac{\\lambda}{2\\pi\\varepsilon_0 r}\\hat{r}$$ explaining why the flat end caps contribute zero flux.",
              marks: 3,
              solution: "On flat caps $\\vec{E}\\perp d\\vec{A}$, so flux is 0. Curved surface gives $E(2\\pi r L) = \\frac{\\lambda L}{\\varepsilon_0}$.",
            },
          ],
          diagramNote:
            "Optional: upload a crisp photo showing your coaxial cylinder of radius $r$, length $L$, and surface normals.",
          rubricCriteria: [
            { id: "c8_1", label: "Symmetry argument (radial $\\vec{E}(r)$)", points: 1 },
            { id: "c8_2", label: "Coaxial Gaussian cylinder defined/sketched", points: 1 },
            { id: "c8_3", label: "Zero flux across flat end caps ($\\vec{E} \\perp d\\vec{A}$)", points: 1 },
            { id: "c8_4", label: "Curved integral $E\\cdot 2\\pi rL = \\lambda L/\\varepsilon_0$", points: 1 },
            { id: "c8_5", label: "Final vector form $\\frac{\\lambda}{2\\pi\\varepsilon_0 r}\\hat{r}$", points: 1 },
          ],
          solutionSteps:
            "$$\\oint \\vec{E}\\cdot d\\vec{A} = E(2\\pi rL) = \\frac{\\lambda L}{\\varepsilon_0} \\implies \\vec{E}(r) = \\frac{\\lambda}{2\\pi\\varepsilon_0 r}\\hat{r}$$",
          chapterTag: "Gauss's Law",
          difficulty: "hard",
          allowSolutionUpload: true,
        },
      ],
    },
  ],
};

export function createStarterHumanPaper(language: ExamPaper["language"] = "en"): ExamPaper {
  return {
    version: 1,
    id: `human_${Date.now().toString(36)}`,
    examName: "",
    topic: "",
    language,
    durationMinutes: 30,
    timeFormat: "mm:ss",
    greetingNote: "",
    generalInstructions: [],
    difficultyLabel: "Custom",
    authorType: "human",
    origin: "human_authored",
    security: {
      preventSelection: true,
      shieldOnBlur: true,
      watermark: true,
      blockPrintShortcut: false,
    },
    generatedBy: {
      mode: "agent",
      provider: "claude",
      generatedAt: Date.now(),
    },
    sections: [],
  };
}

export function createExampleHumanPaper(language: ExamPaper["language"] = "en"): ExamPaper {
  return {
    version: 1,
    id: `human_${Date.now().toString(36)}`,
    examName: "Calculus & Series Practice Set",
    topic: "Mathematics · Human-Authored",
    language,
    durationMinutes: 30,
    timeFormat: "mm:ss",
    greetingNote: "Welcome, <name>. This paper was authored directly in Vellum's Human Studio.",
    generalInstructions: [
      "Show clean mathematical steps using LaTeX notation where helpful.",
      "Both human examiner grading and full-context AI grading are enabled.",
    ],
    difficultyLabel: "Custom",
    authorType: "human",
    origin: "human_authored",
    security: {
      preventSelection: true,
      shieldOnBlur: true,
      watermark: true,
      blockPrintShortcut: false,
    },
    generatedBy: {
      mode: "agent",
      provider: "claude",
      generatedAt: Date.now(),
    },
    sections: [
      {
        id: "hsec_a",
        title: "Section A — Quick Concept Checks",
        questionType: "mcq",
        timeLimitMinutes: 10,
        numberingStyle: "arabic",
        marking: { correct: 2, incorrect: -0.5, skipped: 0 },
        allowSolutionUpload: false,
        questions: [
          {
            id: "hq_1",
            number: 1,
            type: "mcq",
            prompt: "Evaluate the limit $$\\lim_{x \\to 0} \\frac{\\sin(3x)}{x}$$",
            options: ["A) $0$", "B) $1$", "C) $3$", "D) $\\infty$"],
            correctAnswer: "C",
            solutionSteps: "Using $\\lim_{u\\to 0} \\frac{\\sin u}{u} = 1$, multiply top and bottom by $3$ to get $3$.",
          },
        ],
      },
      {
        id: "hsec_b",
        title: "Section B — Structured Proof",
        questionType: "proof",
        timeLimitMinutes: 20,
        numberingStyle: "roman_upper",
        marking: { correct: 5, incorrect: 0, skipped: 0, partialMode: "rubric" },
        allowSolutionUpload: true,
        questions: [
          {
            id: "hq_2",
            number: 2,
            type: "proof",
            prompt: "Investigate convergence of the harmonic and $p$-series:",
            subParts: [
              {
                id: "hsp_1",
                label: "(i)",
                prompt: "Show using the integral test that $\\sum_{n=1}^{\\infty} \\frac{1}{n^2}$ converges.",
                marks: 3,
                solution: "$\\int_1^{\\infty} x^{-2}\\,dx = 1 < \\infty$, so the series converges.",
              },
              {
                id: "hsp_2",
                label: "(ii)",
                prompt: "State for which real values of $p$ the series $\\sum_{n=1}^{\\infty} \\frac{1}{n^p}$ diverges.",
                marks: 2,
                solution: "Diverges for all $p \\le 1$.",
              },
            ],
            solutionSteps: "Compare $\\frac{1}{n^p}$ with $\\int_1^\\infty x^{-p}\\,dx$.",
            allowSolutionUpload: true,
          },
        ],
      },
    ],
  };
}

export const SAMPLE_PAST_PAPER_ANALYSIS: PastPaperAnalysis = {
  examName: "2024 Classical Mechanics & Oscillations Mid-Term",
  topic: "Physics — Rotational Dynamics & SHM",
  durationMinutes: 60,
  inferredSyllabusSummary:
    "Focused heavily on rigid-body rolling without slipping, torque balance around instantaneous centers, and coupled small-angle oscillations.",
  chapters: [
    {
      id: "pa_ch1",
      chapter: "Rotational Kinematics & Moment of Inertia",
      referenceBook: "Kleppner & Kolenkow — An Introduction to Mechanics",
      whereToFind: "Ch. 6–7 (Torque & Parallel Axis)",
      weightage: 45,
    },
    {
      id: "pa_ch2",
      chapter: "Simple Harmonic & Coupled Oscillations",
      referenceBook: "H.C. Verma — Concepts of Physics Vol. 1",
      whereToFind: "Ch. 12 (SHM Energy & Small Angles)",
      weightage: 35,
    },
    {
      id: "pa_ch3",
      chapter: "Work-Energy & Angular Momentum Conservation",
      referenceBook: "Morin — Introduction to Classical Mechanics",
      whereToFind: "Ch. 8–9",
      weightage: 20,
    },
  ],
  difficultyPreset: "challenging",
  difficultyMix: { easy: 15, medium: 35, hard: 35, hots: 15 },
  difficultyNotes:
    "Multi-step derivations with minimal plug-in arithmetic; rewards diagram setup and boundary checks.",
  markingSummary:
    "MCQ (+3 / −1), Numerical Box (+4 / 0, floored at 0), and Rubric Proof (+6 / 0).",
  sections: [
    {
      id: "pa_s1",
      title: "Section A — Analytical MCQ",
      questionType: "mcq",
      questionCount: 4,
      marking: { correct: 3, incorrect: -1, skipped: 0 },
      allowSolutionUpload: false,
      includeRubric: true,
    },
    {
      id: "pa_s2",
      title: "Section B — Numerical Box",
      questionType: "box_answer",
      questionCount: 2,
      marking: { correct: 4, incorrect: 0, skipped: 0, sectionFloor: 0 },
      allowSolutionUpload: false,
      includeRubric: true,
    },
    {
      id: "pa_s3",
      title: "Section C — Derivation & Proof",
      questionType: "proof",
      questionCount: 1,
      marking: {
        correct: 6,
        incorrect: 0,
        skipped: 0,
        partialMode: "rubric",
        rubricCriteria: [
          { id: "pr1", label: "Free-body & axis diagram", points: 2 },
          { id: "pr2", label: "Constraint & torque equations", points: 3 },
          { id: "pr3", label: "Limiting-case check", points: 1 },
        ],
      },
      allowSolutionUpload: true,
      includeRubric: true,
    },
  ],
  convertedPaper: {
    version: 1,
    id: "paper_converted_sample_mechanics",
    examName: "2024 Classical Mechanics & Oscillations Mid-Term",
    topic: "Physics — Rotational Dynamics & SHM (Converted Past Paper)",
    durationMinutes: 60,
    greetingNote: "Welcome, <name>. This past paper was reconstructed into an interactive, printable booklet.",
    generalInstructions: [
      "Converted from the uploaded reference exam while preserving original marking weights.",
      "Use Print / PDF to export a crisp exam sheet, or open Studio to generate a fresh mock with the same syllabus.",
    ],
    difficultyLabel: "Challenging",
    origin: "past_paper_converted",
    generatedBy: {
      mode: "agent",
      provider: "claude",
      generatedAt: 1735600000000,
    },
    sections: [
      {
        id: "cp_s1",
        title: "Section A — Analytical MCQ",
        questionType: "mcq",
        marking: { correct: 3, incorrect: -1, skipped: 0 },
        allowSolutionUpload: false,
        questions: [
          {
            id: "cp_q1",
            number: 1,
            type: "mcq",
            prompt:
              "A solid cylinder and a hollow hoop of equal mass and radius roll without slipping from rest down the same incline. Which reaches the bottom first?",
            options: [
              "A) Solid cylinder",
              "B) Hollow hoop",
              "C) Both arrive together",
              "D) Depends on the mass",
            ],
            correctAnswer: "A",
            solutionSteps:
              "a = g sinθ / (1 + I/(mR²)). The solid cylinder has I/(mR²) = 1/2 < 1, so it accelerates faster.",
            chapterTag: "Rotational Kinematics",
            difficulty: "easy",
          },
        ],
      },
      {
        id: "cp_s2",
        title: "Section B — Numerical Box",
        questionType: "box_answer",
        marking: { correct: 4, incorrect: 0, skipped: 0, sectionFloor: 0 },
        allowSolutionUpload: false,
        questions: [
          {
            id: "cp_q2",
            number: 2,
            type: "box_answer",
            prompt:
              "A mass-spring system oscillates with angular frequency ω = 4 rad/s and amplitude A = 0.25 m. What is its maximum speed (in m/s)?",
            correctAnswer: "1",
            numericTolerance: 0.02,
            solutionSteps: "v_max = Aω = 0.25 × 4 = 1 m/s.",
            chapterTag: "SHM",
            difficulty: "easy",
          },
        ],
      },
    ],
  },
};
