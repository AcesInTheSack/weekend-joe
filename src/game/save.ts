import { LEVELS } from "@/game/levels";

export type SaveData = {
  version: 1;
  unlocked: number;
  stars: number[];
  best: number;
  lifetime: number;
  muted: boolean;
  yardBriefed: boolean;
};

const KEY = "weekend-joe-save-v1";

export const emptySave = (): SaveData => ({
  version: 1,
  unlocked: 1,
  stars: LEVELS.map(() => 0),
  best: 0,
  lifetime: 0,
  muted: false,
  yardBriefed: false,
});

export function loadSave(): SaveData {
  if (typeof localStorage === "undefined") return emptySave();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptySave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const base = emptySave();
    if (parsed.version !== 1) return base;
    const stars = base.stars.map((star, index) => clamp(parsed.stars?.[index] ?? star, 0, 3));
    let unlocked = clamp(parsed.unlocked ?? 1, 1, LEVELS.length);
    const oldLength = parsed.stars?.length ?? 0;
    if (oldLength > 0 && oldLength < LEVELS.length && (parsed.stars?.[oldLength - 1] ?? 0) > 0) {
      unlocked = Math.max(unlocked, oldLength + 1);
    }
    return {
      version: 1,
      unlocked,
      stars,
      best: Math.max(0, Math.floor(parsed.best ?? 0)),
      lifetime: Math.max(0, Math.floor(parsed.lifetime ?? 0)),
      muted: Boolean(parsed.muted),
      yardBriefed: Boolean(parsed.yardBriefed),
    };
  } catch {
    return emptySave();
  }
}

export function writeSave(save: SaveData) {
  localStorage.setItem(KEY, JSON.stringify(save));
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
