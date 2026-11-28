import {
  ChoiceId,
  SCENES,
  SceneId,
  StarId,
  TOTAL_STARS,
  TraitKey,
} from '../data/storyData';

export interface WorldAtmosphere {
  warmth: number;
  bloom: number;
  serenity: number;
  newPaths: number;
}

export interface WorldMemory {
  choices: Record<SceneId, ChoiceId | null>;
  visitedOrder: SceneId[];
  collectedStarIds: StarId[];
  hasLostCar: boolean;
  returnedCar: boolean;
  showMissingHints: boolean;
  targetAtmosphere: WorldAtmosphere;
  currentAtmosphere: WorldAtmosphere;
}

const BASE_ATMOSPHERE: WorldAtmosphere = {
  warmth: 0.08,
  bloom: 0.06,
  serenity: 0.25,
  newPaths: 0.0,
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function computeTraitScores(
  choices: Record<SceneId, ChoiceId | null>
): Record<TraitKey, number> {
  const scores: Record<TraitKey, number> = {
    empathy: 0,
    calm: 0,
    courage: 0,
  };

  for (const scene of SCENES) {
    const picked = choices[scene.id];
    if (!picked) continue;
    const opt = scene.choices.find((c) => c.id === picked);
    if (opt?.isAccepted && opt.trait) {
      scores[opt.trait] += 1;
    }
  }
  return scores;
}

export function computeTargetAtmosphere(
  choices: Record<SceneId, ChoiceId | null>,
  collectedStarIds: StarId[]
): WorldAtmosphere {
  let warmth = BASE_ATMOSPHERE.warmth;
  let bloom = BASE_ATMOSPHERE.bloom;
  let serenity = BASE_ATMOSPHERE.serenity;
  let newPaths = BASE_ATMOSPHERE.newPaths;

  for (const scene of SCENES) {
    const picked = choices[scene.id];
    if (!picked) continue;
    const option = scene.choices.find((c) => c.id === picked);
    if (!option || !option.isAccepted) continue;
    warmth += option.impact.warmth;
    bloom += option.impact.bloom;
    serenity += option.impact.serenity;
    newPaths += option.impact.newPaths;
  }

  const starRatio = TOTAL_STARS > 0 ? collectedStarIds.length / TOTAL_STARS : 0;
  bloom += starRatio * 0.28;
  warmth += starRatio * 0.2;

  return {
    warmth: clamp01(warmth),
    bloom: clamp01(bloom),
    serenity: clamp01(serenity),
    newPaths: clamp01(newPaths),
  };
}

export function createInitialWorldMemory(): WorldMemory {
  return {
    choices: {
      scene_01: null,
      scene_02: null,
      scene_03: null,
    },
    visitedOrder: [],
    collectedStarIds: [],
    hasLostCar: false,
    returnedCar: false,
    showMissingHints: false,
    targetAtmosphere: { ...BASE_ATMOSPHERE },
    currentAtmosphere: { ...BASE_ATMOSPHERE },
  };
}

export function applyChoiceToMemory(
  memory: WorldMemory,
  sceneId: SceneId,
  choiceId: ChoiceId
): { nextMemory: WorldMemory; newlyAwardedStars: StarId[] } {
  const scene = SCENES.find((s) => s.id === sceneId);
  const opt = scene?.choices.find((c) => c.id === choiceId);
  if (!scene || !opt || !opt.isAccepted) {
    return { nextMemory: memory, newlyAwardedStars: [] };
  }

  const nextChoices: Record<SceneId, ChoiceId | null> = {
    ...memory.choices,
    [sceneId]: choiceId,
  };
  const visitedOrder = memory.visitedOrder.includes(sceneId)
    ? memory.visitedOrder
    : [...memory.visitedOrder, sceneId];

  const newlyAwardedStars: StarId[] = [];
  const nextStars = [...memory.collectedStarIds];

  if (!nextStars.includes(scene.interactionStarId)) {
    nextStars.push(scene.interactionStarId);
    newlyAwardedStars.push(scene.interactionStarId);
  }

  const allThreeDone = SCENES.every((s) => nextChoices[s.id] !== null);
  if (allThreeDone && !nextStars.includes('star_problem_solver')) {
    nextStars.push('star_problem_solver');
    newlyAwardedStars.push('star_problem_solver');
  }

  return {
    nextMemory: {
      ...memory,
      choices: nextChoices,
      visitedOrder,
      collectedStarIds: nextStars,
      targetAtmosphere: computeTargetAtmosphere(nextChoices, nextStars),
      currentAtmosphere: { ...memory.currentAtmosphere },
    },
    newlyAwardedStars,
  };
}

export function collectStarInMemory(memory: WorldMemory, starId: StarId): WorldMemory {
  if (memory.collectedStarIds.includes(starId)) return memory;
  const nextStars = [...memory.collectedStarIds, starId];
  return {
    ...memory,
    collectedStarIds: nextStars,
    targetAtmosphere: computeTargetAtmosphere(memory.choices, nextStars),
    currentAtmosphere: { ...memory.currentAtmosphere },
  };
}

export function stepAtmosphereLerp(memory: WorldMemory, dt: number): void {
  const factor = Math.min(1, dt * 1.9);
  const cur = memory.currentAtmosphere;
  const tgt = memory.targetAtmosphere;
  cur.warmth += (tgt.warmth - cur.warmth) * factor;
  cur.bloom += (tgt.bloom - cur.bloom) * factor;
  cur.serenity += (tgt.serenity - cur.serenity) * factor;
  cur.newPaths += (tgt.newPaths - cur.newPaths) * factor;
}

export function countCompletedScenes(memory: WorldMemory): number {
  return Object.values(memory.choices).filter((c) => c !== null).length;
}
