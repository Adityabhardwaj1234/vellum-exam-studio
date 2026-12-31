"use client";

import { useEffect, useState } from "react";
import { AppLanguage } from "./types";
import { loadProfile } from "./storage";

export interface LanguageMeta {
  code: AppLanguage;
  name: string;
  nativeName: string;
  greeting: string;
  promptPhrase: string;
  speechTag: string;
  dir: "ltr" | "rtl";
  accent: string;
}

export const LANGUAGES: LanguageMeta[] = [
  {
    code: "en",
    name: "English",
    nativeName: "English",
    greeting: "Hello",
    promptPhrase: "Choose your primary language",
    speechTag: "en-US",
    dir: "ltr",
    accent: "#2563eb",
  },
  {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    greeting: "नमस्ते",
    promptPhrase: "अपनी मुख्य भाषा चुनें",
    speechTag: "hi-IN",
    dir: "ltr",
    accent: "#ea580c",
  },
  {
    code: "bn",
    name: "Bengali",
    nativeName: "বাংলা",
    greeting: "নমস্কার",
    promptPhrase: "আপনার প্রধান ভাষা নির্বাচন করুন",
    speechTag: "bn-IN",
    dir: "ltr",
    accent: "#059669",
  },
  {
    code: "ta",
    name: "Tamil",
    nativeName: "தமிழ்",
    greeting: "வணக்கம்",
    promptPhrase: "உங்கள் முதன்மை மொழியைத் தேர்ந்தெடுக்கவும்",
    speechTag: "ta-IN",
    dir: "ltr",
    accent: "#db2777",
  },
  {
    code: "es",
    name: "Spanish",
    nativeName: "Español",
    greeting: "Hola",
    promptPhrase: "Elige tu idioma principal",
    speechTag: "es-ES",
    dir: "ltr",
    accent: "#d97706",
  },
  {
    code: "fr",
    name: "French",
    nativeName: "Français",
    greeting: "Bonjour",
    promptPhrase: "Choisissez votre langue principale",
    speechTag: "fr-FR",
    dir: "ltr",
    accent: "#4f46e5",
  },
  {
    code: "de",
    name: "German",
    nativeName: "Deutsch",
    greeting: "Hallo",
    promptPhrase: "Wähle deine Hauptsprache",
    speechTag: "de-DE",
    dir: "ltr",
    accent: "#0891b2",
  },
  {
    code: "ja",
    name: "Japanese",
    nativeName: "日本語",
    greeting: "こんにちは",
    promptPhrase: "メイン言語を選択してください",
    speechTag: "ja-JP",
    dir: "ltr",
    accent: "#e11d48",
  },
  {
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    greeting: "مرحباً",
    promptPhrase: "اختر لغتك الأساسية",
    speechTag: "ar-SA",
    dir: "rtl",
    accent: "#7c3aed",
  },
];

export const LANGUAGE_MAP: Record<AppLanguage, LanguageMeta> = Object.fromEntries(
  LANGUAGES.map((l) => [l.code, l])
) as Record<AppLanguage, LanguageMeta>;

export function resolveLanguage(val?: string | null): AppLanguage {
  if (val && val in LANGUAGE_MAP) return val as AppLanguage;
  return "en";
}

export function getLanguageMeta(val?: string | null): LanguageMeta {
  return LANGUAGE_MAP[resolveLanguage(val)];
}

export interface UiBundle {
  nav: {
    aiStudio: string;
    buildPaper: string;
    library: string;
    settings: string;
    openStudio: string;
    getStarted: string;
    setup: string;
  };
  common: {
    back: string;
    next: string;
    save: string;
    delete: string;
    cancel: string;
    listen: string;
    stop: string;
    dictate: string;
    recording: string;
    transcribing: string;
    apiKeyTranscriptionNote: string;
    openSettings: string;
    loadExample: string;
    startBlank: string;
    showGuide: string;
    hideGuide: string;
  };
  paper: {
    msqHeading: string;
    interactiveAttempt: string;
    focusMode: string;
    scoreAndGrade: string;
    bookletPrint: string;
    showKeys: string;
    submitPaper: string;
    hint: string;
    flag: string;
    flagged: string;
    scratchpad: string;
    answerInBox: string;
    oneLineAnswer: string;
    shortAnswer: string;
    longAnswer: string;
    typedProof: string;
    humanGrade: string;
    saveHumanGrade: string;
    scoreMaxLabel: string;
    feedbackLabel: string;
    rubricChecklist: string;
    answerKey: string;
    solution: string;
    rubric: string;
    correct: string;
    incorrect: string;
    partial: string;
    skipped: string;
    resetAll: string;
    retryMissed: string;
    aiCheckApi: string;
    aiCheckChat: string;
    printPdf: string;
    share: string;
    customizeView: string;
    protectedBadge: string;
    humanAuthored: string;
    aiGenerated: string;
    autoSaved: string;
    paperLangPill: string;
    marksLabel: string;
    questionsLabel: string;
    viewBreakdown: string;
    sectionCol: string;
    awardedCol: string;
    maxCol: string;
    ruleCol: string;
    previous: string;
    selectOne: string;
  };
  studios: {
    aiTitle: string;
    aiSubtitle: string;
    aiGuideTitle: string;
    aiGuideWhat: string;
    aiGuideSteps: [string, string, string];
    humanTitle: string;
    humanSubtitle: string;
    humanGuideTitle: string;
    humanGuideWhat: string;
    humanGuideSteps: [string, string, string];
    paperLanguageLabel: string;
    paperLanguageHelp: string;
    emptyTitle: string;
    emptyBody: string;
    addFirstSection: string;
    saveDraft: string;
    publishOpen: string;
    showPreview: string;
    hidePreview: string;
    switchToHuman: string;
    switchToAi: string;
    newBlueprintTab: string;
    practicePastTab: string;
    draftsBtn: string;
    examName: string;
    topic: string;
    duration: string;
    timerFormat: string;
    instructions: string;
  };
  library: {
    eyebrow: string;
    title: string;
    subtitle: string;
    all: string;
    aiGenerated: string;
    humanCreated: string;
    newAiExam: string;
    buildPaper: string;
    importJson: string;
    searchPlaceholder: string;
    savedDrafts: string;
    humanDrafts: string;
    aiDrafts: string;
    openPaper: string;
    resumeHuman: string;
    resumeAi: string;
    emptyAi: string;
    emptyHuman: string;
  };
  settings: {
    eyebrow: string;
    title: string;
    appLanguageTitle: string;
    appLanguageSub: string;
    speechTitle: string;
    speechSub: string;
    localNameTitle: string;
    providerTitle: string;
    saveBtn: string;
    appearanceTitle: string;
    storageTitle: string;
  };
  onboarding: {
    stepLang: string;
    stepName: string;
    stepProvider: string;
    stepFeel: string;
    stepTour: string;
    langSub: string;
    pointerText: string;
    continueToName: string;
    nameTitle: string;
    nameSub: string;
    providerTitle: string;
    feelTitle: string;
    tourTitle: string;
    tourSub: string;
    navTitle: string;
    createGuideTitle: string;
    aiCardTitle: string;
    humanCardTitle: string;
    sampleCardTitle: string;
  };
}

const EN: UiBundle = {
  nav: {
    aiStudio: "AI Studio",
    buildPaper: "Build Paper",
    library: "Library",
    settings: "Settings",
    openStudio: "Open Studio",
    getStarted: "Get Started",
    setup: "Setup / Onboarding",
  },
  common: {
    back: "Back",
    next: "Next",
    save: "Save",
    delete: "Delete",
    cancel: "Cancel",
    listen: "Listen",
    stop: "Stop",
    dictate: "Dictate",
    recording: "Listening…",
    transcribing: "Transcribing…",
    apiKeyTranscriptionNote: "Uses your API key for transcription",
    openSettings: "Add key in Settings",
    loadExample: "Load Example",
    startBlank: "Start Blank",
    showGuide: "How this works",
    hideGuide: "Hide guide",
  },
  paper: {
    msqHeading: "One or more options is/are correct",
    interactiveAttempt: "Interactive Attempt",
    focusMode: "Focus Mode",
    scoreAndGrade: "Score & Grade",
    bookletPrint: "Booklet Print",
    showKeys: "Show answer keys & rubrics",
    submitPaper: "Submit & Score Paper",
    hint: "Hint",
    flag: "Flag",
    flagged: "Flagged",
    scratchpad: "Scratchpad",
    answerInBox: "Answer in Box",
    oneLineAnswer: "One-line answer",
    shortAnswer: "Short answer",
    longAnswer: "Long answer / derivation",
    typedProof: "Typed proof / summary (optional if uploading photo)",
    humanGrade: "Human Grade / Override",
    saveHumanGrade: "Save Human Grade",
    scoreMaxLabel: "Score",
    feedbackLabel: "Examiner / Self Feedback",
    rubricChecklist: "Step-by-Step Self-Check Rubric",
    answerKey: "Answer Key",
    solution: "Solution",
    rubric: "Rubric",
    correct: "Correct",
    incorrect: "Incorrect",
    partial: "Partial",
    skipped: "Skipped",
    resetAll: "Reset All",
    retryMissed: "Retry Missed",
    aiCheckApi: "Full-Context AI Check",
    aiCheckChat: "AI-Check via Chat",
    printPdf: "Print / PDF",
    share: "Share",
    customizeView: "Customize View",
    protectedBadge: "Protected",
    humanAuthored: "Human-Authored Paper",
    aiGenerated: "AI Generated",
    autoSaved: "Progress auto-saved locally",
    paperLangPill: "Paper language",
    marksLabel: "marks",
    questionsLabel: "Questions",
    viewBreakdown: "View Score Breakdown",
    sectionCol: "Section",
    awardedCol: "Awarded",
    maxCol: "Max",
    ruleCol: "Applied Rule",
    previous: "Previous",
    selectOne: "Select one option",
  },
  studios: {
    aiTitle: "Compose your exam blueprint",
    aiSubtitle: "Starts blank every time unless you have a saved draft. Add your syllabus, rules, and generate.",
    aiGuideTitle: "What is AI Studio?",
    aiGuideWhat: "Tell Vellum your topic, syllabus chapters, and custom marking rules — it builds a clean brief for Claude, ChatGPT, or Gemini and turns the reply into an interactive exam.",
    aiGuideSteps: [
      "1. Enter Exam Name, Language & optional Syllabus / Reference PDF.",
      "2. Add Sections with any marking scheme (negative, positive, grace, or formula).",
      "3. Generate via API key or copy the ready-made brief into mobile chat.",
    ],
    humanTitle: "Build your own paper",
    humanSubtitle: "Starts clean with zero dummy data unless a draft is saved. Create cards with live LaTeX preview.",
    humanGuideTitle: "What is Human Paper Studio?",
    humanGuideWhat: "Write your own questions, options, Roman numeral sub-parts, and solutions just like Kahoot — with real-time math preview and hybrid Human + AI grading.",
    humanGuideSteps: [
      "1. Pick a paper language, title, and total time above.",
      "2. Click 'Add Section' to create MCQ, Multi-Select (1+ correct), Box, or Proof cards.",
      "3. Write your solution/rubric and press 'Publish & Open Paper'.",
    ],
    paperLanguageLabel: "Paper Language (keeps only this paper in this language)",
    paperLanguageHelp: "Does not change the rest of the app's language.",
    emptyTitle: "Clean slate — ready when you are",
    emptyBody: "No dummy data is auto-filled. Add your first section below, or load an example only if you want a quick tour.",
    addFirstSection: "Add First Section",
    saveDraft: "Save Draft",
    publishOpen: "Publish & Open Paper",
    showPreview: "Live Preview",
    hidePreview: "Hide Preview",
    switchToHuman: "Human Studio",
    switchToAi: "AI Studio",
    newBlueprintTab: "Create Blueprint",
    practicePastTab: "Practice Past Paper",
    draftsBtn: "Drafts",
    examName: "Exam Name",
    topic: "Subject / Topic",
    duration: "Total Time (min)",
    timerFormat: "Timer Format",
    instructions: "Header Instructions (Optional)",
  },
  library: {
    eyebrow: "Local Library",
    title: "Papers & Drafts",
    subtitle: "Clearly separated into AI-generated and human-created exams — stored privately on your device.",
    all: "All",
    aiGenerated: "AI-Generated",
    humanCreated: "Human-Created",
    newAiExam: "New AI Exam",
    buildPaper: "Build Paper",
    importJson: "Import JSON",
    searchPlaceholder: "Search exams or topics…",
    savedDrafts: "Saved Drafts",
    humanDrafts: "Human Builder Drafts",
    aiDrafts: "AI Blueprint Drafts",
    openPaper: "Open Paper",
    resumeHuman: "Resume in Human Builder",
    resumeAi: "Resume in AI Studio",
    emptyAi: "No AI-generated papers yet.",
    emptyHuman: "No human-created papers yet.",
  },
  settings: {
    eyebrow: "Preferences & Keys",
    title: "Settings",
    appLanguageTitle: "App Language",
    appLanguageSub: "Changes menus, studios, and buttons across the entire app. Individual papers keep their own chosen language.",
    speechTitle: "Voice Transcription & Read-Aloud",
    speechSub: "Dictation inside AI Studio and Human Studio uses your saved OpenAI or Gemini API key directly from your browser. Text-to-Speech uses OpenAI TTS when an OpenAI key is saved, or your browser's built-in voice otherwise.",
    localNameTitle: "Local First Name",
    providerTitle: "AI Provider & Model Picker",
    saveBtn: "Save Settings",
    appearanceTitle: "Appearance",
    storageTitle: "Local Storage & Backups",
  },
  onboarding: {
    stepLang: "Language",
    stepName: "First Name",
    stepProvider: "Provider",
    stepFeel: "Math & Feel",
    stepTour: "Guide & Start",
    langSub: "Pick the language for Vellum's menus and guides. You can still create any paper in a different language later.",
    pointerText: "Tap your language below to begin",
    continueToName: "Continue",
    nameTitle: "What first name should Vellum call you?",
    nameSub: "Stored strictly in your browser's localStorage and never sent to any AI provider.",
    providerTitle: "Choose your AI provider",
    feelTitle: "Tune math, timers & focus shield",
    tourTitle: "You're ready — here's how Vellum works",
    tourSub: "A quick map so everything feels effortless from your very first paper.",
    navTitle: "App Navigation",
    createGuideTitle: "Two ways to create any paper",
    aiCardTitle: "AI Paper Studio",
    humanCardTitle: "Human Paper Builder",
    sampleCardTitle: "Sample Math Paper",
  },
};

const HI: UiBundle = {
  nav: {
    aiStudio: "एआई स्टूडियो",
    buildPaper: "पेपर बनाएँ",
    library: "लाइब्रेरी",
    settings: "सेटिंग्स",
    openStudio: "स्टूडियो खोलें",
    getStarted: "शुरू करें",
    setup: "सेटअप",
  },
  common: {
    back: "वापस",
    next: "आगे",
    save: "सहेजें",
    delete: "हटाएँ",
    cancel: "रद्द करें",
    listen: "सुनें",
    stop: "रोकें",
    dictate: "बोलकर लिखें",
    recording: "सुन रहे हैं…",
    transcribing: "लिखा जा रहा है…",
    apiKeyTranscriptionNote: "ट्रांसक्रिप्शन के लिए आपकी API कुंजी का उपयोग होता है",
    openSettings: "सेटिंग्स में कुंजी जोड़ें",
    loadExample: "उदाहरण लोड करें",
    startBlank: "खाली से शुरू करें",
    showGuide: "यह कैसे काम करता है",
    hideGuide: "गाइड छिपाएँ",
  },
  paper: {
    msqHeading: "एक या अधिक विकल्प सही हैं",
    interactiveAttempt: "हल करें",
    focusMode: "फ़ोकस मोड",
    scoreAndGrade: "अंक व जाँच",
    bookletPrint: "प्रिंट बुकलेट",
    showKeys: "उत्तर कुंजी व नियम दिखाएँ",
    submitPaper: "पेपर जमा करें व स्कोर देखें",
    hint: "संकेत",
    flag: "चिह्नित करें",
    flagged: "चिह्नित",
    scratchpad: "रफ़ कार्य",
    answerInBox: "बॉक्स में उत्तर लिखें",
    oneLineAnswer: "एक पंक्ति में उत्तर",
    shortAnswer: "संक्षिप्त उत्तर",
    longAnswer: "दीर्घ उत्तर",
    typedProof: "प्रमाण / मुख्य चरण (फ़ोटो अपलोड विकल्प के साथ)",
    humanGrade: "शिक्षक / स्वयं जाँच",
    saveHumanGrade: "अंक सहेजें",
    scoreMaxLabel: "अंक",
    feedbackLabel: "प्रतिक्रिया / टिप्पणी",
    rubricChecklist: "स्व-जाँच रूब्रिक",
    answerKey: "उत्तर कुंजी",
    solution: "हल",
    rubric: "रूब्रिक",
    correct: "सही",
    incorrect: "गलत",
    partial: "आंशिक",
    skipped: "छोड़ा गया",
    resetAll: "सब रीसेट करें",
    retryMissed: "गलत प्रश्न फिर से हल करें",
    aiCheckApi: "पूर्ण-संदर्भ AI जाँच",
    aiCheckChat: "चैट से AI जाँच",
    printPdf: "प्रिंट / PDF",
    share: "साझा करें",
    customizeView: "दृश्य बदलें",
    protectedBadge: "सुरक्षित",
    humanAuthored: "मानव-निर्मित पेपर",
    aiGenerated: "AI द्वारा निर्मित",
    autoSaved: "आपका उत्तर स्वतः सहेजा जा रहा है",
    paperLangPill: "पेपर भाषा",
    marksLabel: "अंक",
    questionsLabel: "प्रश्न",
    viewBreakdown: "स्कोर विवरण देखें",
    sectionCol: "खंड",
    awardedCol: "प्राप्त",
    maxCol: "अधिकतम",
    ruleCol: "लागू नियम",
    previous: "पिछला",
    selectOne: "एक विकल्प चुनें",
  },
  studios: {
    aiTitle: "अपना परीक्षा ब्लूप्रिंट बनाएँ",
    aiSubtitle: "जब तक कोई सहेजा ड्राफ़्ट न हो, यह बिल्कुल खाली खुलता है।",
    aiGuideTitle: "AI स्टूडियो क्या है?",
    aiGuideWhat: "अपना विषय, पाठ्यक्रम और अंकन नियम लिखें — Vellum Claude, ChatGPT या Gemini से पूरा इंटरैक्टिव पेपर बना देगा।",
    aiGuideSteps: [
      "1. परीक्षा का नाम, भाषा और पाठ्यक्रम या PDF जोड़ें।",
      "2. अपनी पसंद की अंक योजना के साथ खंड (Section) जोड़ें।",
      "3. API कुंजी से या मोबाइल चैट में ब्रीफ़ पेस्ट करके पेपर बनाएँ।",
    ],
    humanTitle: "अपना पेपर स्वयं बनाएँ",
    humanSubtitle: "बिना किसी नकली डेटा के खाली शुरू होता है। लाइव LaTeX प्रीव्यू के साथ प्रश्न लिखें।",
    humanGuideTitle: "ह्यूमन पेपर स्टूडियो क्या है?",
    humanGuideWhat: "Kahoot की तरह कार्ड दर कार्ड अपने प्रश्न, रोमन उप-भाग, उत्तर और हल खुद लिखें — और मानव या AI दोनों से जाँच करें।",
    humanGuideSteps: [
      "1. ऊपर पेपर की भाषा, नाम और कुल समय चुनें।",
      "2. 'पहला खंड जोड़ें' पर क्लिक करें और MCQ, बहु-विकल्प या प्रूफ़ प्रश्न लिखें।",
      "3. अपना हल जोड़ें और 'प्रकाशित करें व पेपर खोलें' दबाएँ।",
    ],
    paperLanguageLabel: "पेपर की भाषा (केवल यह पेपर इसी भाषा में रहेगा)",
    paperLanguageHelp: "इससे पूरे ऐप की भाषा नहीं बदलेगी।",
    emptyTitle: "बिल्कुल खाली शुरुआत — तैयार हैं?",
    emptyBody: "कोई नकली डेटा अपने-आप नहीं भरा गया है। अपना पहला खंड जोड़ें, या देखने के लिए उदाहरण लोड करें।",
    addFirstSection: "पहला खंड जोड़ें",
    saveDraft: "ड्राफ़्ट सहेजें",
    publishOpen: "प्रकाशित करें व पेपर खोलें",
    showPreview: "लाइव प्रीव्यू",
    hidePreview: "प्रीव्यू छिपाएँ",
    switchToHuman: "ह्यूमन स्टूडियो",
    switchToAi: "AI स्टूडियो",
    newBlueprintTab: "नया ब्लूप्रिंट",
    practicePastTab: "पुराना पेपर अभ्यास",
    draftsBtn: "ड्राफ़्ट",
    examName: "परीक्षा का नाम",
    topic: "विषय / टॉपिक",
    duration: "कुल समय (मिनट)",
    timerFormat: "टाइमर प्रारूप",
    instructions: "सामान्य निर्देश (वैकल्पिक)",
  },
  library: {
    eyebrow: "स्थानीय लाइब्रेरी",
    title: "पेपर और ड्राफ़्ट",
    subtitle: "AI द्वारा निर्मित और मानव-निर्मित पेपर अलग-अलग — आपके ब्राउज़र में सुरक्षित।",
    all: "सभी",
    aiGenerated: "AI-निर्मित",
    humanCreated: "मानव-निर्मित",
    newAiExam: "नया AI पेपर",
    buildPaper: "पेपर बनाएँ",
    importJson: "JSON आयात करें",
    searchPlaceholder: "परीक्षा या विषय खोजें…",
    savedDrafts: "सहेजे गए ड्राफ़्ट",
    humanDrafts: "ह्यूमन बिल्डर ड्राफ़्ट",
    aiDrafts: "AI ब्लूप्रिंट ड्राफ़्ट",
    openPaper: "पेपर खोलें",
    resumeHuman: "ह्यूमन बिल्डर में खोलें",
    resumeAi: "AI स्टूडियो में खोलें",
    emptyAi: "अभी कोई AI-निर्मित पेपर नहीं है।",
    emptyHuman: "अभी कोई मानव-निर्मित पेपर नहीं है।",
  },
  settings: {
    eyebrow: "प्राथमिकताएँ व कुंजियाँ",
    title: "सेटिंग्स",
    appLanguageTitle: "ऐप की भाषा",
    appLanguageSub: "पूरे ऐप के मेनू, बटन और गाइड बदलती है। हर पेपर अपनी चुनी भाषा में ही रहता है।",
    speechTitle: "वॉइस ट्रांसक्रिप्शन और सुनना (TTS)",
    speechSub: "स्टूडियो में बोलकर लिखने के लिए आपकी OpenAI या Gemini API कुंजी का उपयोग होता है।",
    localNameTitle: "आपका पहला नाम (लोकल)",
    providerTitle: "AI प्रदाता व मॉडल चयन",
    saveBtn: "सेटिंग्स सहेजें",
    appearanceTitle: "दिखावट (थीम)",
    storageTitle: "लोकल स्टोरेज और बैकअप",
  },
  onboarding: {
    stepLang: "भाषा",
    stepName: "नाम",
    stepProvider: "प्रदाता",
    stepFeel: "गणित व अनुभव",
    stepTour: "गाइड व शुरुआत",
    langSub: "ऐप के मेनू और गाइड के लिए भाषा चुनें। पेपर बनाते समय आप अलग भाषा भी चुन सकते हैं।",
    pointerText: "शुरू करने के लिए अपनी भाषा चुनें",
    continueToName: "आगे बढ़ें",
    nameTitle: "Vellum आपको किस पहले नाम से बुलाए?",
    nameSub: "यह केवल आपके ब्राउज़र में सुरक्षित रहता है और किसी AI को कभी नहीं भेजा जाता।",
    providerTitle: "अपना AI प्रदाता चुनें",
    feelTitle: "गणित, टाइमर और सुरक्षा चुनें",
    tourTitle: "सब तैयार है — ऐसे इस्तेमाल करें Vellum",
    tourSub: "एक आसान नक्शा ताकि पहला पेपर बनाना बिल्कुल सरल हो।",
    navTitle: "ऐप नेविगेशन",
    createGuideTitle: "पेपर बनाने के दो आसान तरीके",
    aiCardTitle: "AI पेपर स्टूडियो",
    humanCardTitle: "ह्यूमन पेपर बिल्डर",
    sampleCardTitle: "सैंपल गणित पेपर",
  },
};

const ES: UiBundle = {
  ...EN,
  nav: { aiStudio: "Estudio IA", buildPaper: "Crear Examen", library: "Biblioteca", settings: "Ajustes", openStudio: "Abrir Estudio", getStarted: "Empezar", setup: "Configuración" },
  common: { ...EN.common, back: "Atrás", next: "Siguiente", save: "Guardar", delete: "Eliminar", listen: "Escuchar", stop: "Parar", dictate: "Dictar", recording: "Escuchando…", transcribing: "Transcribiendo…", apiKeyTranscriptionNote: "Usa tu clave API para la transcripción", loadExample: "Cargar ejemplo", startBlank: "Empezar en blanco", showGuide: "Cómo funciona", hideGuide: "Ocultar guía" },
  paper: { ...EN.paper, msqHeading: "Una o más opciones son correctas", interactiveAttempt: "Resolver", scoreAndGrade: "Puntuación", bookletPrint: "Imprimir", showKeys: "Mostrar respuestas y rúbricas", submitPaper: "Enviar y calificar", hint: "Pista", flag: "Marcar", flagged: "Marcada", humanGrade: "Calificar manualmente", saveHumanGrade: "Guardar nota", correct: "Correcto", incorrect: "Incorrecto", partial: "Parcial", skipped: "Omitido", printPdf: "Imprimir / PDF", share: "Compartir", paperLangPill: "Idioma del examen" },
  studios: { ...EN.studios, aiTitle: "Diseña tu examen con IA", humanTitle: "Crea tu propio examen", paperLanguageLabel: "Idioma del examen (solo este examen)", paperLanguageHelp: "No cambia el idioma del resto de la app.", emptyTitle: "Lienzo en blanco — listo cuando quieras", addFirstSection: "Añadir primera sección", publishOpen: "Publicar y abrir", saveDraft: "Guardar borrador", switchToHuman: "Estudio Humano", switchToAi: "Estudio IA" },
  library: { ...EN.library, title: "Exámenes y borradores", all: "Todos", aiGenerated: "Generados por IA", humanCreated: "Creados por ti", openPaper: "Abrir examen" },
  settings: { ...EN.settings, title: "Ajustes", appLanguageTitle: "Idioma de la aplicación", saveBtn: "Guardar ajustes" },
  onboarding: { ...EN.onboarding, pointerText: "Toca tu idioma abajo para comenzar", continueToName: "Continuar", nameTitle: "¿Cuál es tu primer nombre?" },
};

const FR: UiBundle = {
  ...EN,
  nav: { aiStudio: "Studio IA", buildPaper: "Créer Sujet", library: "Bibliothèque", settings: "Réglages", openStudio: "Ouvrir Studio", getStarted: "Commencer", setup: "Configuration" },
  common: { ...EN.common, back: "Retour", next: "Suivant", save: "Enregistrer", delete: "Supprimer", listen: "Écouter", stop: "Arrêter", dictate: "Dicter", recording: "Écoute…", transcribing: "Transcription…", apiKeyTranscriptionNote: "Utilise votre clé API pour la transcription", loadExample: "Charger un exemple", showGuide: "Comment ça marche", hideGuide: "Masquer le guide" },
  paper: { ...EN.paper, msqHeading: "Une ou plusieurs réponses sont correctes", interactiveAttempt: "Composer", scoreAndGrade: "Note & Correction", bookletPrint: "Impression", showKeys: "Afficher corrigés et barèmes", submitPaper: "Soumettre et noter", hint: "Indice", flag: "Marquer", humanGrade: "Correction humaine", saveHumanGrade: "Enregistrer la note", correct: "Correct", incorrect: "Incorrect", partial: "Partiel", skipped: "Passé", share: "Partager", paperLangPill: "Langue du sujet" },
  studios: { ...EN.studios, aiTitle: "Concevez votre examen IA", humanTitle: "Créez votre propre sujet", paperLanguageLabel: "Langue du sujet (uniquement ce sujet)", paperLanguageHelp: "Ne change pas la langue de l’application.", emptyTitle: "Page vierge — prête à créer", addFirstSection: "Ajouter une section", publishOpen: "Publier et ouvrir", saveDraft: "Sauvegarder" },
  onboarding: { ...EN.onboarding, pointerText: "Choisissez votre langue ci-dessous", continueToName: "Continuer", nameTitle: "Quel prénom Vellum doit-il utiliser ?" },
};

const DE: UiBundle = {
  ...EN,
  nav: { aiStudio: "KI-Studio", buildPaper: "Prüfung bauen", library: "Bibliothek", settings: "Einstellungen", openStudio: "Studio öffnen", getStarted: "Loslegen", setup: "Einrichtung" },
  common: { ...EN.common, back: "Zurück", next: "Weiter", save: "Speichern", delete: "Löschen", listen: "Vorlesen", stop: "Stopp", dictate: "Diktieren", apiKeyTranscriptionNote: "Verwendet deinen API-Schlüssel für die Transkription", loadExample: "Beispiel laden", showGuide: "So funktioniert's", hideGuide: "Anleitung ausblenden" },
  paper: { ...EN.paper, msqHeading: "Eine oder mehrere Antworten sind richtig", interactiveAttempt: "Bearbeiten", scoreAndGrade: "Ergebnis", bookletPrint: "Druckansicht", submitPaper: "Abgeben & bewerten", hint: "Hinweis", humanGrade: "Manuell bewerten", saveHumanGrade: "Note speichern", paperLangPill: "Prüfungssprache" },
  studios: { ...EN.studios, aiTitle: "KI-Prüfung entwerfen", humanTitle: "Eigene Prüfung erstellen", paperLanguageLabel: "Prüfungssprache (nur für dieses Papier)", paperLanguageHelp: "Ändert nicht die App-Sprache.", emptyTitle: "Leere Vorlage — bereit", addFirstSection: "Ersten Abschnitt hinzufügen", publishOpen: "Veröffentlichen & öffnen" },
  onboarding: { ...EN.onboarding, pointerText: "Tippe unten auf deine Sprache", continueToName: "Weiter", nameTitle: "Wie lautet dein Vorname?" },
};

const JA: UiBundle = {
  ...EN,
  nav: { aiStudio: "AIスタジオ", buildPaper: "問題作成", library: "ライブラリ", settings: "設定", openStudio: "スタジオを開く", getStarted: "はじめる", setup: "初期設定" },
  common: { ...EN.common, back: "戻る", next: "次へ", save: "保存", delete: "削除", listen: "読み上げ", stop: "停止", dictate: "音声入力", apiKeyTranscriptionNote: "文字起こしにあなたのAPIキーを使用します", loadExample: "例を読み込む", showGuide: "使い方", hideGuide: "閉じる" },
  paper: { ...EN.paper, msqHeading: "正解は1つ以上あります", interactiveAttempt: "解答する", scoreAndGrade: "採点結果", bookletPrint: "印刷プレビュー", showKeys: "解答と採点基準を表示", submitPaper: "提出して採点", hint: "ヒント", flag: "フラグ", humanGrade: "手動採点", saveHumanGrade: "採点を保存", correct: "正解", incorrect: "不正解", partial: "部分点", skipped: "未解答", share: "共有", paperLangPill: "問題の言語" },
  studios: { ...EN.studios, aiTitle: "AI試験ブループリントを作成", humanTitle: "自分で問題を作成", paperLanguageLabel: "この問題の言語（この問題のみ適用）", paperLanguageHelp: "アプリ全体の言語は変わりません。", emptyTitle: "白紙の状態です", addFirstSection: "最初のセクションを追加", publishOpen: "公開して開く" },
  onboarding: { ...EN.onboarding, pointerText: "下の言語をタップして開始", continueToName: "次へ", nameTitle: "お名前（ファーストネーム）は？" },
};

const AR: UiBundle = {
  ...EN,
  nav: { aiStudio: "استوديو الذكاء", buildPaper: "إنشاء اختبار", library: "المكتبة", settings: "الإعدادات", openStudio: "فتح الاستوديو", getStarted: "ابدأ الآن", setup: "الإعداد" },
  common: { ...EN.common, back: "رجوع", next: "التالي", save: "حفظ", delete: "حذف", listen: "استماع", stop: "إيقاف", dictate: "إملاء صوتي", apiKeyTranscriptionNote: "يستخدم مفتاح API الخاص بك لتحويل الصوت إلى نص", loadExample: "تحميل مثال", showGuide: "كيف يعمل", hideGuide: "إخفاء الدليل" },
  paper: { ...EN.paper, msqHeading: "خيار واحد أو أكثر صحيح", interactiveAttempt: "حل الاختبار", scoreAndGrade: "النتيجة والتصحيح", bookletPrint: "طباعة", showKeys: "إظهار الإجابات ومعايير التصحيح", submitPaper: "إرسال وحساب الدرجة", hint: "تلميح", flag: "تمييز", humanGrade: "تصحيح بشري", saveHumanGrade: "حفظ الدرجة", correct: "صحيح", incorrect: "خطأ", partial: "جزئي", skipped: "متروك", share: "مشاركة", paperLangPill: "لغة الاختبار" },
  studios: { ...EN.studios, aiTitle: "صمم اختبارك بالذكاء الاصطناعي", humanTitle: "أنشئ اختبارك بنفسك", paperLanguageLabel: "لغة الاختبار (لهذه الورقة فقط)", paperLanguageHelp: "لا يغيّر لغة التطبيق بالكامل.", emptyTitle: "صفحة فارغة — جاهز للبدء", addFirstSection: "إضافة أول قسم", publishOpen: "نشر وفتح الاختبار" },
  onboarding: { ...EN.onboarding, pointerText: "اضغط على لغتك أدناه للبدء", continueToName: "متابعة", nameTitle: "ما اسمك الأول؟" },
};

const BN: UiBundle = {
  ...EN,
  nav: { aiStudio: "AI স্টুডিও", buildPaper: "প্রশ্নপত্র তৈরি", library: "লাইব্রেরি", settings: "সেটিংস", openStudio: "স্টুডিও খুলুন", getStarted: "শুরু করুন", setup: "সেটআপ" },
  common: { ...EN.common, back: "পিছনে", next: "পরবর্তী", save: "সংরক্ষণ", delete: "মুছুন", listen: "শুনুন", stop: "থামুন", dictate: "বলে লিখুন", apiKeyTranscriptionNote: "ট্রান্সক্রিপশনের জন্য আপনার API কী ব্যবহৃত হয়", loadExample: "উদাহরণ লোড করুন", showGuide: "কীভাবে কাজ করে", hideGuide: "গাইড লুকান" },
  paper: { ...EN.paper, msqHeading: "এক বা একাধিক উত্তর সঠিক", interactiveAttempt: "উত্তর দিন", scoreAndGrade: "নম্বর ও মূল্যায়ন", bookletPrint: "প্রিন্ট", submitPaper: "জমা দিন", hint: "ইঙ্গিত", humanGrade: "হাতে মূল্যায়ন", saveHumanGrade: "নম্বর সংরক্ষণ", paperLangPill: "প্রশ্নপত্রের ভাষা" },
  studios: { ...EN.studios, paperLanguageLabel: "প্রশ্নপত্রের ভাষা (শুধু এই পত্রটির জন্য)", paperLanguageHelp: "অ্যাপের বাকি ভাষা পরিবর্তন হবে না।", addFirstSection: "প্রথম বিভাগ যোগ করুন", publishOpen: "প্রকাশ ও খুলুন" },
  onboarding: { ...EN.onboarding, pointerText: "শুরু করতে নিচে আপনার ভাষা নির্বাচন করুন", continueToName: "এগিয়ে যান", nameTitle: "আপনার প্রথম নাম কী?" },
};

const TA: UiBundle = {
  ...EN,
  nav: { aiStudio: "AI ஸ்டுடியோ", buildPaper: "வினாத்தாள் உருவாக்கு", library: "நூலகம்", settings: "அமைப்புகள்", openStudio: "ஸ்டுடியோ திற", getStarted: "தொடங்கு", setup: "அமைப்பு" },
  common: { ...EN.common, back: "பின்", next: "அடுத்து", save: "சேமி", delete: "நீக்கு", listen: "கேளுங்கள்", stop: "நிறுத்து", dictate: "பேசி எழுது", apiKeyTranscriptionNote: "குரல் மாற்றத்திற்கு உங்கள் API திறவுகோல் பயன்படுத்தப்படுகிறது", loadExample: "உதாரணம் ஏற்று", showGuide: "எப்படி செயல்படும்", hideGuide: "வழிகாட்டியை மறை" },
  paper: { ...EN.paper, msqHeading: "ஒன்று அல்லது அதற்கு மேற்பட்ட விடைகள் சரி", interactiveAttempt: "விடையளி", scoreAndGrade: "மதிப்பெண்", bookletPrint: "அச்சு", submitPaper: "சமர்ப்பி", hint: "குறிப்பு", humanGrade: "நேரடி மதிப்பீடு", saveHumanGrade: "மதிப்பெண் சேமி", paperLangPill: "வினாத்தாள் மொழி" },
  studios: { ...EN.studios, paperLanguageLabel: "வினாத்தாள் மொழி (இந்த தாளுக்கு மட்டும்)", paperLanguageHelp: "ஆப்பின் பிற பகுதிகளின் மொழியை மாற்றாது.", addFirstSection: "முதல் பிரிவைச் சேர்", publishOpen: "வெளியிட்டு திற" },
  onboarding: { ...EN.onboarding, pointerText: "தொடங்க கீழே உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்", continueToName: "தொடரவும்", nameTitle: "உங்கள் முதல் பெயர் என்ன?" },
};

export const UI_BUNDLES: Record<AppLanguage, UiBundle> = {
  en: EN,
  hi: HI,
  es: ES,
  fr: FR,
  de: DE,
  ja: JA,
  ar: AR,
  bn: BN,
  ta: TA,
};

export function getUiStrings(lang?: string | null): UiBundle {
  return UI_BUNDLES[resolveLanguage(lang)];
}

export function broadcastLanguageChange(lang: AppLanguage): void {
  if (typeof window === "undefined") return;
  document.documentElement.lang = lang;
  document.documentElement.dir = LANGUAGE_MAP[lang].dir;
  window.dispatchEvent(new CustomEvent("vellum:language-changed", { detail: lang }));
}

export function useAppLanguage(): { lang: AppLanguage; t: UiBundle; dir: "ltr" | "rtl" } {
  const [lang, setLang] = useState<AppLanguage>("en");

  useEffect(() => {
    const sync = () => {
      const next = resolveLanguage(loadProfile().uiLanguage);
      setLang(next);
      document.documentElement.lang = next;
      document.documentElement.dir = LANGUAGE_MAP[next].dir;
    };
    const timer = window.setTimeout(sync, 0);
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<AppLanguage>).detail;
      if (detail && detail in LANGUAGE_MAP) {
        setLang(detail);
        document.documentElement.lang = detail;
        document.documentElement.dir = LANGUAGE_MAP[detail].dir;
      } else {
        sync();
      }
    };
    window.addEventListener("vellum:language-changed", onCustom);
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("vellum:language-changed", onCustom);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return { lang, t: UI_BUNDLES[lang], dir: LANGUAGE_MAP[lang].dir };
}
