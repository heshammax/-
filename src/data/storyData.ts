export type SceneId = 'scene_01' | 'scene_02' | 'scene_03';
export type ChoiceId = 'A' | 'B' | 'C';
export type TraitKey = 'empathy' | 'calm' | 'courage';

export type HeroPoseKey =
  | 'front_standing'
  | 'side_standing'
  | 'happy'
  | 'sad'
  | 'surprised'
  | 'confused'
  | 'thinking'
  | 'calm'
  | 'waving';

export type NpcMood = 'sad' | 'frustrated' | 'shy' | 'calm' | 'hopeful' | 'happy';

export interface WorldImpact {
  warmth: number;
  bloom: number;
  serenity: number;
  newPaths: number;
}

export interface ChoiceOption {
  id: ChoiceId;
  label: string;
  isAccepted: boolean;
  trait?: TraitKey;
  retryHint?: string;
  heroReactionPose: HeroPoseKey;
  npcReactionMood: NpcMood;
  responseLine: string;
  educationalMessage: string;
  accentColor: string;
  impact: WorldImpact;
  effectSummary: string;
}

export interface SceneDefinition {
  id: SceneId;
  order: number;
  title: string;
  npcName: string;
  worldX: number;
  hiddenAudioKey: string;
  revealAudioKey: string;
  dialogue: string;
  hiddenHint: string;
  hiddenEmotionLabel: string;
  initialNpcMood: NpcMood;
  heroListenPose: HeroPoseKey;
  accessoryColor: string;
  accessoryType: 'scarf' | 'cap' | 'satchel';
  interactionStarId: StarId;
  choices: [ChoiceOption, ChoiceOption, ChoiceOption];
}

export interface PlatformItem {
  id: string;
  x: number;
  y: number;
  width: number;
  accentColor: string;
  inClouds?: boolean;
}

export type StarId =
  | 'star_explorer'
  | 'star_courage'
  | 'star_curiosity'
  | 'star_inter_1'
  | 'star_inter_2'
  | 'star_inter_3'
  | 'star_cuteness'
  | 'star_problem_solver'
  | 'star_luck'
  | 'star_loyalty';

export interface StarDefinition {
  id: StarId;
  name: string;
  color: string;
  category: 'hidden' | 'interaction' | 'other';
  defaultHintX: number;
  defaultHintY: number;
  shortNote: string;
}

export interface PathPropItem {
  id: 'cat' | 'tree' | 'ball' | 'bell' | 'flowers';
  x: number;
  label: string;
}

export const WORLD_CONFIG = {
  minX: 45,
  width: 5200,
  lostCarX: 110,
  heroStartX: 920,
  sadChildX: 4720,
  endingBoardX: 5020,
  interactDistance: 130,
};

// Zig-zag parkour: ground platform -> cloud 1 (right) -> cloud 2 (left) -> cloud 3 (right) -> cloud 4 (far left, high in the sky)
export const PLATFORMS: PlatformItem[] = [
  { id: 'plat_step_1', x: 2470, y: 95, width: 150, accentColor: '#7FA9C9' },
  {
    id: 'plat_cloud_1',
    x: 2625,
    y: 190,
    width: 145,
    accentColor: '#F4D77A',
    inClouds: true,
  },
  {
    id: 'plat_cloud_2',
    x: 2445,
    y: 290,
    width: 145,
    accentColor: '#A8C9A0',
    inClouds: true,
  },
  {
    id: 'plat_cloud_3',
    x: 2615,
    y: 390,
    width: 145,
    accentColor: '#E8AEB5',
    inClouds: true,
  },
  {
    id: 'plat_cloud_4',
    x: 2415,
    y: 495,
    width: 155,
    accentColor: '#F4D77A',
    inClouds: true,
  },
  { id: 'plat_extra', x: 3960, y: 92, width: 145, accentColor: '#A8C9A0' },
];

export const PATH_PROPS: PathPropItem[] = [
  { id: 'cat', x: 1220, label: 'قطة لطيفة' },
  { id: 'tree', x: 1580, label: 'شجرة الاستكشاف' },
  { id: 'ball', x: 2880, label: 'كورة ملونة' },
  { id: 'bell', x: 3780, label: 'جرس الفضول' },
  { id: 'flowers', x: 4460, label: 'زهور الطريق' },
];

export const CAT_STAR_X = 1275;
export const TREE_STAR_X = 1635;
export const BELL_STAR_X = 3830;
export const COURAGE_STAR_POS = { x: 2415, y: 562 };
export const LUCK_STAR_POS = { x: 3500, y: 28 };

export const STARS: StarDefinition[] = [
  {
    id: 'star_explorer',
    name: 'نجمة الاستكشاف',
    color: '#A8C9A0',
    category: 'hidden',
    defaultHintX: 1580,
    defaultHintY: 135,
    shortNote: 'ابحث في الشجرة مرتين لتسقط النجمة!',
  },
  {
    id: 'star_courage',
    name: 'نجمة الشجاعة',
    color: '#7FA9C9',
    category: 'hidden',
    defaultHintX: 2415,
    defaultHintY: 562,
    shortNote: 'اتسلق السحاب لفوق خالص عند أعلى سحابة!',
  },
  {
    id: 'star_curiosity',
    name: 'نجمة الفضول',
    color: '#F4D77A',
    category: 'hidden',
    defaultHintX: 3780,
    defaultHintY: 95,
    shortNote: 'رُنّ الجرس أكثر من مرة لتظهر النجمة.',
  },
  {
    id: 'star_inter_1',
    name: 'نجمة الصداقة',
    color: '#7FA9C9',
    category: 'interaction',
    defaultHintX: 1980,
    defaultHintY: 165,
    shortNote: 'تحدث مع الطفل الأول واكتشف مشاعره.',
  },
  {
    id: 'star_inter_2',
    name: 'نجمة الطمأنينة',
    color: '#E8AEB5',
    category: 'interaction',
    defaultHintX: 3180,
    defaultHintY: 165,
    shortNote: 'ساعد الطفل الثاني في مشكلة لعبته.',
  },
  {
    id: 'star_inter_3',
    name: 'نجمة الثقة',
    color: '#A8C9A0',
    category: 'interaction',
    defaultHintX: 4160,
    defaultHintY: 165,
    shortNote: 'شجّع الطفل الثالث ليتكلم بثقة.',
  },
  {
    id: 'star_cuteness',
    name: 'نجمة اللطافة',
    color: '#E8AEB5',
    category: 'other',
    defaultHintX: 1220,
    defaultHintY: 85,
    shortNote: 'طبطب على القطة 3 مرات بلطف.',
  },
  {
    id: 'star_problem_solver',
    name: 'نجمة حلّال المشاكل',
    color: '#F4D77A',
    category: 'other',
    defaultHintX: 4160,
    defaultHintY: 195,
    shortNote: 'تظهر بعد مساعدة الأطفال الثلاثة جميعًا.',
  },
  {
    id: 'star_luck',
    name: 'نجمة الحظ',
    color: '#F4D77A',
    category: 'other',
    defaultHintX: 3500,
    defaultHintY: 45,
    shortNote: 'نجمة لامعة موجودة على الأرض في الطريق.',
  },
  {
    id: 'star_loyalty',
    name: 'نجمة المساعدة والوفاء',
    color: '#7FA9C9',
    category: 'other',
    defaultHintX: 4720,
    defaultHintY: 135,
    shortNote: 'أرجِع العربية الضائعة من أقصى اليسار للطفل الحزين.',
  },
];

export const TOTAL_STARS = STARS.length; // 10

export const INTRO_CONTENT = {
  title: 'حكاية جواك',
  subtitle: 'كل واحد جواه مشاعر مخبية.. تقدر تكتشفها؟',
  namePromptLabel: 'اكتب اسمك',
  namePlaceholder: 'مثال: عمر أو ليلى',
  nameRequiredHint: 'اكتب اسمك الأول عشان نبدأ الحكاية سوا',
  startButton: 'يلا نبدأ',
  introAudioKey: 'intro',
  endingAudioKey: 'ending',
  endingTitle: 'نهاية الرحلة الجميلة!',
  endingSubtitle: 'كل خطوة واختيار منك لوّن عالمنا.',
};

export function formatWithName(template: string, playerName: string): string {
  const safe = playerName.trim() || 'صديقي';
  return template.replace(/\{name\}/g, safe);
}

export const SCENES: SceneDefinition[] = [
  {
    id: 'scene_01',
    order: 1,
    title: 'أصحابي ملعبونيش',
    npcName: 'الطفل بالكوفية الزرقا',
    worldX: 1980,
    hiddenAudioKey: 'char1_hidden',
    revealAudioKey: 'char1_reveal',
    dialogue: 'أهلاً يا {name}… أصحابي لعبوا من غيري وأنا زعلان، أعمل إيه؟',
    hiddenHint: 'في حاجة مخبية جواه.. اكتشفها',
    hiddenEmotionLabel: 'زعل',
    initialNpcMood: 'sad',
    heroListenPose: 'thinking',
    accessoryColor: '#7FA9C9',
    accessoryType: 'scarf',
    interactionStarId: 'star_inter_1',
    choices: [
      {
        id: 'A',
        label: 'أبعد لوحدي ومكلّمش حد تاني.',
        isAccepted: false,
        retryHint: 'جرب تاني، يمكن في طريقة أحسن',
        heroReactionPose: 'sad',
        npcReactionMood: 'sad',
        responseLine: 'جرب تاني، يمكن في طريقة أحسن.',
        educationalMessage: '',
        accentColor: '#B9B6AE',
        impact: { warmth: 0, bloom: 0, serenity: 0, newPaths: 0 },
        effectSummary: '',
      },
      {
        id: 'B',
        label: 'أسألهم بهدوء ليه ملعبونيش.',
        isAccepted: true,
        trait: 'empathy',
        heroReactionPose: 'happy',
        npcReactionMood: 'happy',
        responseLine: 'فكرة حلوة يا {name}، هسألهم بهدوء يمكن مخدوش بالهم!',
        educationalMessage: 'الكلام اللطيف يوضح سوء الفهم ويقرّب الأصحاب.',
        accentColor: '#F4D77A',
        impact: { warmth: 0.36, bloom: 0.36, serenity: 0.22, newPaths: 0.25 },
        effectSummary: 'ارتاح وتفتحت الزهور حوالين الأصحاب',
      },
      {
        id: 'C',
        label: 'آخد نفَس هادي وأرتاح شوية الأول.',
        isAccepted: true,
        trait: 'calm',
        heroReactionPose: 'happy',
        npcReactionMood: 'happy',
        responseLine: 'عندك حق يا {name}، ههدى الأول وبعدين أفكر بهدوء.',
        educationalMessage: 'لما نهدأ، نعرف نفكر كويس ونختار صح.',
        accentColor: '#7FA9C9',
        impact: { warmth: 0.26, bloom: 0.3, serenity: 0.38, newPaths: 0.2 },
        effectSummary: 'هدي الجو ونزل نسيم مريح حوالينا',
      },
    ],
  },
  {
    id: 'scene_02',
    order: 2,
    title: 'اللعبة اللي اتكسرت',
    npcName: 'الطفلة بالطاقية الوردي',
    worldX: 3180,
    hiddenAudioKey: 'char2_hidden',
    revealAudioKey: 'char2_reveal',
    dialogue: 'يا {name}… لعبتي اتكسرت وأنا متضايق أوي، أتصرف إزاي؟',
    hiddenHint: 'في حاجة مخبية جواه.. اكتشفها',
    hiddenEmotionLabel: 'حزن',
    initialNpcMood: 'frustrated',
    heroListenPose: 'confused',
    accessoryColor: '#E8AEB5',
    accessoryType: 'cap',
    interactionStarId: 'star_inter_2',
    choices: [
      {
        id: 'A',
        label: 'أعد من ١ لـ ٥ عشان الضيق يخف.',
        isAccepted: true,
        trait: 'calm',
        heroReactionPose: 'happy',
        npcReactionMood: 'happy',
        responseLine: 'حاسس إني أهدى دلوقتي يا {name}… شكراً لك!',
        educationalMessage: 'التنفس الهادئ يخلي قلبنا يرتاح وقت الزعل.',
        accentColor: '#7FA9C9',
        impact: { warmth: 0.28, bloom: 0.32, serenity: 0.38, newPaths: 0.24 },
        effectSummary: 'نور بيت دافي وظهرت نسمة لطيفة',
      },
      {
        id: 'B',
        label: 'أرمي اللعب كلها وأقفل على نفسي.',
        isAccepted: false,
        retryHint: 'جرب تاني، يمكن في طريقة أحسن',
        heroReactionPose: 'sad',
        npcReactionMood: 'frustrated',
        responseLine: 'جرب تاني، يمكن في طريقة أحسن.',
        educationalMessage: '',
        accentColor: '#B9B6AE',
        impact: { warmth: 0, bloom: 0, serenity: 0, newPaths: 0 },
        effectSummary: '',
      },
      {
        id: 'C',
        label: 'أطلب من حد كبير نصلحها سوا.',
        isAccepted: true,
        trait: 'courage',
        heroReactionPose: 'happy',
        npcReactionMood: 'happy',
        responseLine: 'صح يا {name}! مع المساعدة هترجع تطير وتلعب تاني.',
        educationalMessage: 'طلب المساعدة شجاعة، وسوا نلاقي حلول حلوة.',
        accentColor: '#A8C9A0',
        impact: { warmth: 0.36, bloom: 0.4, serenity: 0.22, newPaths: 0.36 },
        effectSummary: 'طارت الطيارة الورقية بألوانها فوقنا',
      },
    ],
  },
  {
    id: 'scene_03',
    order: 3,
    title: 'أنا خايف أتكلم',
    npcName: 'الطفل بالشنطة الخضرا',
    worldX: 4160,
    hiddenAudioKey: 'char3_hidden',
    revealAudioKey: 'char3_reveal',
    dialogue: 'بص يا {name}… عندي إجابة بس خايف أقولها ليضحكوا عليا!',
    hiddenHint: 'في حاجة مخبية جواه.. اكتشفها',
    hiddenEmotionLabel: 'خوف',
    initialNpcMood: 'shy',
    heroListenPose: 'confused',
    accessoryColor: '#A8C9A0',
    accessoryType: 'satchel',
    interactionStarId: 'star_inter_3',
    choices: [
      {
        id: 'A',
        label: 'أرفع إيدي وأقول كلمة صغيرة بشجاعة.',
        isAccepted: true,
        trait: 'courage',
        heroReactionPose: 'happy',
        npcReactionMood: 'happy',
        responseLine: 'أنا أقدر يا {name}! هرفع إيدي وأجرب دلوقتي.',
        educationalMessage: 'أصغر خطوة شجاعة تخلينا أقوى وأكثر ثقة.',
        accentColor: '#F4D77A',
        impact: { warmth: 0.4, bloom: 0.42, serenity: 0.26, newPaths: 0.38 },
        effectSummary: 'طارت الفراشات الملونة وأشرقت الشمس',
      },
      {
        id: 'B',
        label: 'أحكي لصاحبي اللي جنبي عشان يطمني.',
        isAccepted: true,
        trait: 'empathy',
        heroReactionPose: 'happy',
        npcReactionMood: 'happy',
        responseLine: 'شكراً يا {name}… لما حكيت لصحبي اطمنت أوي!',
        educationalMessage: 'المشاركة مع صحابنا بتخفف الخوف وتدينا أمان.',
        accentColor: '#E8AEB5',
        impact: { warmth: 0.38, bloom: 0.38, serenity: 0.3, newPaths: 0.3 },
        effectSummary: 'تفتحت زهور ملونة وطار نور لطيف',
      },
      {
        id: 'C',
        label: 'أستخبى ومرفعش وشي طول الحصة.',
        isAccepted: false,
        retryHint: 'جرب تاني، يمكن في طريقة أحسن',
        heroReactionPose: 'sad',
        npcReactionMood: 'shy',
        responseLine: 'جرب تاني، يمكن في طريقة أحسن.',
        educationalMessage: '',
        accentColor: '#B9B6AE',
        impact: { warmth: 0, bloom: 0, serenity: 0, newPaths: 0 },
        effectSummary: '',
      },
    ],
  },
];

export interface CertificateBadge {
  title: string;
  subtitle: string;
  accentColor: string;
  grandBadgeTitle?: string;
}

export function getCertificateBadge(
  traitScores: Record<TraitKey, number>,
  starsCount: number
): CertificateBadge {
  const { empathy, calm, courage } = traitScores;
  const maxScore = Math.max(empathy, calm, courage);
  const topCount = [empathy, calm, courage].filter((v) => v === maxScore && v > 0).length;

  let base: CertificateBadge;
  if (maxScore === 0) {
    base = {
      title: 'مكتشف الحكايات الجميلة',
      subtitle: 'مشيت في عالم حكاية جواك وجربت طريق اللطف',
      accentColor: '#F4D77A',
    };
  } else if (topCount >= 2) {
    base = {
      title: 'فنان القلوب والحلول',
      subtitle: 'بتعرف توازن بين الهدوء واللطف والشجاعة في كل موقف',
      accentColor: '#F4D77A',
    };
  } else if (empathy === maxScore) {
    base = {
      title: 'صاحب القلب الحنين',
      subtitle: 'بتسمع صحابك وتحس بيهم وتقرّب القلوب بكلامك الدافي',
      accentColor: '#E8AEB5',
    };
  } else if (courage === maxScore) {
    base = {
      title: 'بطل الخطوة الجريئة',
      subtitle: 'عندك شجاعة تجرب وتطلب المساعدة ومبتستسلمش للخوف',
      accentColor: '#A8C9A0',
    };
  } else {
    base = {
      title: 'حكيم الهدوء والتفكير',
      subtitle: 'بتاخد نفس هادي وتفكر بعقل قبل ما تتصرف وقت الزعل',
      accentColor: '#7FA9C9',
    };
  }

  if (starsCount >= TOTAL_STARS) {
    return {
      ...base,
      grandBadgeTitle: 'وسام الـ ١٠ نجوم الذهبي: حارس النجوم والمشاعر',
    };
  }

  return base;
}
