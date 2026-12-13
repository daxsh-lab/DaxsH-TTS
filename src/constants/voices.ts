import { PacingLevel, TonePreset, VocalCue, VoiceName, VoiceOption } from "../types/tts";

export const DEFAULT_SCRIPT = `Imagine waking up tomorrow…

And every single person on Earth is gone.

No family. No friends. No strangers.

Just you.

At first, you might feel free.

No traffic. No school. No work. No rules.

You could take any car, enter any shop, and live in any house.

But soon, things would change.

Power stations would stop working.

The internet would slowly disappear.

Food in shops would begin to rot.

And without people maintaining buildings, roads, and machines, the world would start falling apart.

You would have millions of books, cars, and houses…

But nobody to talk to.

No one to help you.

And no one to hear your voice.

You would be the richest person on Earth…

But also the loneliest.

Because the world isn't valuable because of what it has.

It's valuable because of who is in it.`;

export const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: "Charon",
    name: "Charon",
    register: "Calm Baritone",
    gender: "Male",
    ageProfile: "Adult (30s-40s)",
    category: "dramatic",
    description: "Grounded, atmospheric storyteller with quiet gravity",
  },
  {
    id: "Kore",
    name: "Kore",
    register: "Firm Alto",
    gender: "Female",
    ageProfile: "Adult (30s-40s)",
    category: "warm",
    description: "Clear, poised narrator with strong emotional clarity",
  },
  {
    id: "Fenrir",
    name: "Fenrir",
    register: "Resonant Bass",
    gender: "Male",
    ageProfile: "Mature Adult (40s-50s)",
    category: "dramatic",
    description: "Cinematic, commanding voice built for dramatic pacing",
  },
  {
    id: "Puck",
    name: "Puck",
    register: "Upbeat Tenor",
    gender: "Male",
    ageProfile: "Youthful / Young Adult (Teens-20s)",
    category: "bright",
    description: "Expressive, nimble cadence with vivid inflection",
  },
  {
    id: "Zephyr",
    name: "Zephyr",
    register: "Bright Soprano",
    gender: "Female",
    ageProfile: "Young Adult (20s)",
    category: "bright",
    description: "Crisp, luminous tone suited for modern essays",
  },
  {
    id: "Aoede",
    name: "Aoede",
    register: "Breezy Alto",
    gender: "Female",
    ageProfile: "Adult (25-40)",
    category: "warm",
    description: "Relaxed, natural storytelling with effortless warmth",
  },
  {
    id: "Orus",
    name: "Orus",
    register: "Deep Baritone",
    gender: "Male",
    ageProfile: "Mature Adult (40s-50s)",
    category: "dramatic",
    description: "Firm, steady voice ideal for documentary narration",
  },
  {
    id: "Leda",
    name: "Leda",
    register: "Youthful Soprano",
    gender: "Female",
    ageProfile: "Child / Teen / Young (8-22)",
    category: "bright",
    description: "Energetic, bright delivery with playful agility",
  },
  {
    id: "Achernar",
    name: "Achernar",
    register: "Soft Soprano",
    gender: "Female",
    ageProfile: "Young Adult (Teens-20s)",
    category: "warm",
    description: "Gentle, tender warmth suited for intimate monologues",
  },
  {
    id: "Algenib",
    name: "Algenib",
    register: "Gravelly Bass",
    gender: "Male",
    ageProfile: "Older / Elderly (55-80+)",
    category: "dramatic",
    description: "Textured, weathered timbre with gritty character",
  },
  {
    id: "Algieba",
    name: "Algieba",
    register: "Smooth Baritone",
    gender: "Male",
    ageProfile: "Adult (30s-40s)",
    category: "warm",
    description: "Velvety, flowing low voice with calm assurance",
  },
  {
    id: "Alnilam",
    name: "Alnilam",
    register: "Confident Baritone",
    gender: "Male",
    ageProfile: "Adult (30s-45)",
    category: "dramatic",
    description: "Bold, decisive delivery for trailers and speeches",
  },
  {
    id: "Autonoe",
    name: "Autonoe",
    register: "Bright Alto",
    gender: "Female",
    ageProfile: "Adult (25-35)",
    category: "bright",
    description: "Radiant, articulate voice with uplifting energy",
  },
  {
    id: "Callirrhoe",
    name: "Callirrhoe",
    register: "Easy-Going Alto",
    gender: "Female",
    ageProfile: "Adult (25-40)",
    category: "warm",
    description: "Friendly, conversational tone with relaxed charm",
  },
  {
    id: "Despina",
    name: "Despina",
    register: "Smooth Alto",
    gender: "Female",
    ageProfile: "Adult (30s-40s)",
    category: "warm",
    description: "Polished, silky narration for refined storytelling",
  },
  {
    id: "Enceladus",
    name: "Enceladus",
    register: "Breathy Tenor",
    gender: "Male",
    ageProfile: "Young Adult (20s)",
    category: "warm",
    description: "Soft, close-mic breathiness for reflective passages",
  },
  {
    id: "Erinome",
    name: "Erinome",
    register: "Clear Alto",
    gender: "Female",
    ageProfile: "Adult (30s)",
    category: "bright",
    description: "Crisp, precise enunciation with clean cadence",
  },
  {
    id: "Gacrux",
    name: "Gacrux",
    register: "Mature Alto",
    gender: "Female",
    ageProfile: "Mature / Elderly (50s-75+)",
    category: "dramatic",
    description: "Seasoned, thoughtful voice carrying lived-in depth",
  },
  {
    id: "Iapetus",
    name: "Iapetus",
    register: "Clear Baritone",
    gender: "Male",
    ageProfile: "Adult (30s-40s)",
    category: "dramatic",
    description: "Clean, resonant voice for structured narration",
  },
  {
    id: "Pulcherrima",
    name: "Pulcherrima",
    register: "Forward Alto",
    gender: "Female",
    ageProfile: "Young Adult (20s-30s)",
    category: "bright",
    description: "Expressive, upfront presence for dynamic reads",
  },
  {
    id: "Rasalgethi",
    name: "Rasalgethi",
    register: "Measured Tenor",
    gender: "Male",
    ageProfile: "Adult (30s-40s)",
    category: "dramatic",
    description: "Informative, analytical clarity with poised rhythm",
  },
  {
    id: "Sadachbia",
    name: "Sadachbia",
    register: "Lively Tenor",
    gender: "Male",
    ageProfile: "Youthful / Young Adult (10s-20s)",
    category: "bright",
    description: "Spirited, animated delivery full of momentum",
  },
  {
    id: "Sadaltager",
    name: "Sadaltager",
    register: "Authoritative Baritone",
    gender: "Male",
    ageProfile: "Mature / Senior (45-65)",
    category: "dramatic",
    description: "Knowledgeable, commanding presence for essays",
  },
  {
    id: "Schedar",
    name: "Schedar",
    register: "Even Baritone",
    gender: "Male",
    ageProfile: "Adult (30s-45)",
    category: "warm",
    description: "Balanced, steady tone with natural pacing",
  },
  {
    id: "Sulafat",
    name: "Sulafat",
    register: "Warm Alto",
    gender: "Female",
    ageProfile: "Adult (30s-45)",
    category: "warm",
    description: "Inviting, empathetic voice with soft resonance",
  },
  {
    id: "Umbriel",
    name: "Umbriel",
    register: "Relaxed Baritone",
    gender: "Male",
    ageProfile: "Mature / Older (45-65)",
    category: "warm",
    description: "Easy-going, unhurried cadence with quiet charm",
  },
  {
    id: "Vindemiatrix",
    name: "Vindemiatrix",
    register: "Gentle Alto",
    gender: "Female",
    ageProfile: "Mature / Gentle Elder (45-70)",
    category: "warm",
    description: "Compassionate, delicate delivery for tender lines",
  },
  {
    id: "Zubenelgenubi",
    name: "Zubenelgenubi",
    register: "Casual Baritone",
    gender: "Male",
    ageProfile: "Young Adult / Adult (20s-35)",
    category: "bright",
    description: "Natural, everyday conversational storyteller",
  },
];

export const ALLOWED_VOICE_NAMES = new Set<VoiceName>(
  VOICE_OPTIONS.map((v) => v.id)
);

export const EMOTION_OPTIONS = [
  "Contemplative",
  "Melancholic",
  "Warm & Empathetic",
  "Joyful & Upbeat",
  "Playful & Amused",
  "Whispered & Intimate",
  "Suspenseful & Tense",
  "Dramatic & Urgent",
  "Heartbroken & Tender",
  "Sarcastic & Dry",
  "Deadpan & Matter-of-Fact",
  "Serene & Calm",
  "Eerie & Chilling",
];

export const PACING_OPTIONS: PacingLevel[] = [
  "Slow",
  "Measured",
  "Natural",
  "Brisk",
];

export const TONE_PRESETS: TonePreset[] = [
  {
    id: "somber-storyteller",
    label: "Somber Storyteller",
    emotion: "Contemplative",
    pacing: "Slow",
    stylePrompt:
      "Slow, contemplative narrator with deliberate pauses between thoughts, hushed emotional weight, and a reflective close-mic presence.",
  },
  {
    id: "midnight-radio",
    label: "Midnight Radio",
    emotion: "Whispered & Intimate",
    pacing: "Slow",
    stylePrompt:
      "Intimate late-night broadcast host, warm low-end resonance, unhurried pacing, speaking softly as if to a single listener in the dark.",
  },
  {
    id: "warm-documentary",
    label: "Warm Documentary",
    emotion: "Warm & Empathetic",
    pacing: "Measured",
    stylePrompt:
      "Measured, articulate documentary narration with calm clarity, subtle rise on pivotal lines, and grounded human warmth.",
  },
  {
    id: "cinematic-trailer",
    label: "Cinematic Monologue",
    emotion: "Suspenseful & Tense",
    pacing: "Measured",
    stylePrompt:
      "Dramatic, atmospheric voiceover with tense stillness in opening lines, building gravity toward the final realization.",
  },
  {
    id: "quiet-reflection",
    label: "Quiet Reflection",
    emotion: "Melancholic",
    pacing: "Slow",
    stylePrompt:
      "Gentle, vulnerable first-person reflection, soft breathy texture, natural hesitations, and understated sincerity.",
  },
  {
    id: "joyful-upbeat",
    label: "Joyful & Upbeat",
    emotion: "Joyful & Upbeat",
    pacing: "Brisk",
    stylePrompt:
      "Bright, smiling, energetic voice filled with genuine enthusiasm, buoyant rhythm, and light natural warmth.",
  },
  {
    id: "playful-amused",
    label: "Playful & Amused",
    emotion: "Playful & Amused",
    pacing: "Natural",
    stylePrompt:
      "Mischievous, amused conversational tone with a grin in the voice, playful timing, and effortless lightheartedness.",
  },
  {
    id: "heartbroken-tender",
    label: "Heartbroken & Tender",
    emotion: "Heartbroken & Tender",
    pacing: "Slow",
    stylePrompt:
      "Fragile, emotionally raw delivery on the edge of a quiet ache, soft vocal breaks, and deep human tenderness.",
  },
  {
    id: "urgent-intense",
    label: "Urgent & Intense",
    emotion: "Dramatic & Urgent",
    pacing: "Brisk",
    stylePrompt:
      "High-stakes, urgent delivery with tight focus, crisp articulation, and escalating emotional intensity.",
  },
  {
    id: "sarcastic-dry",
    label: "Dry & Sarcastic",
    emotion: "Sarcastic & Dry",
    pacing: "Natural",
    stylePrompt:
      "Deadpan, dryly amused delivery with sharp timing, understated irony, and raised-eyebrow inflection.",
  },
  {
    id: "zack-d-films",
    label: "Zack D. Films Style",
    emotion: "Deadpan & Matter-of-Fact",
    pacing: "Natural",
    stylePrompt:
      "Steady, natural-paced short-form explainer narrator with calm, deadpan matter-of-fact authority, crisp diction, brief clean pauses between facts, and an inquisitive hook cadence that builds quiet suspense.",
  },
  {
    id: "horror-storyteller",
    label: "Horror Storytelling",
    emotion: "Eerie & Chilling",
    pacing: "Measured",
    stylePrompt:
      "Eerie, spine-chilling horror narrator with hushed close-mic dread, steady flowing cadence, tight unsettling pauses before reveals, and low menacing gravity.",
  },
];

export const VOCAL_CUES: VocalCue[] = [
  {
    tag: "<breath>",
    label: "Breath",
    hint: "Inserts an audible intake of breath",
  },
  {
    tag: "<sigh>",
    label: "Sigh",
    hint: "Inserts an expressive sigh",
  },
  {
    tag: "<laugh>",
    label: "Laugh",
    hint: "Inserts a natural laugh",
  },
  {
    tag: "<chuckle>",
    label: "Chuckle",
    hint: "Inserts a soft chuckle",
  },
  {
    tag: "<giggle>",
    label: "Giggle",
    hint: "Inserts a light playful giggle",
  },
  {
    tag: "<gasp>",
    label: "Gasp",
    hint: "Inserts a sudden sharp gasp",
  },
  {
    tag: "<exhales>",
    label: "Exhale",
    hint: "Inserts a quiet exhalation",
  },
  {
    tag: "<short pause>",
    label: "Pause",
    hint: "Inserts a brief dramatic pause",
  },
];
