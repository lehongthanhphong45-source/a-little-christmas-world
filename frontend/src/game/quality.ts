// Graphics quality tiers — the game targets a low-end laptop (Dell XPS 13 9350)
// and common phones first, then scales up. "auto" resolves from device signals.

export type QualityTier = "low" | "medium" | "high";

export interface QualityParams {
  pixelRatio: number;
  shadows: boolean;
  shadowMapSize: number;
  snowCount: number;
  starCount: number;
  pointLights: number;
  antialias: boolean;
}

export const QUALITY_PARAMS: Record<QualityTier, QualityParams> = {
  low: { pixelRatio: 0.75, shadows: false, shadowMapSize: 512, snowCount: 350, starCount: 150, pointLights: 0, antialias: false },
  medium: { pixelRatio: 1, shadows: true, shadowMapSize: 1024, snowCount: 800, starCount: 350, pointLights: 2, antialias: true },
  high: { pixelRatio: Math.min(typeof window !== "undefined" ? window.devicePixelRatio : 1, 2), shadows: true, shadowMapSize: 2048, snowCount: 1500, starCount: 600, pointLights: 4, antialias: true },
};

export function detectQuality(): QualityTier {
  if (typeof navigator === "undefined") return "low";
  const cores = navigator.hardwareConcurrency || 4;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const smallScreen = Math.min(window.screen.width, window.screen.height) < 500;
  const lowMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory !== undefined
    && (navigator as Navigator & { deviceMemory: number }).deviceMemory <= 4;
  if (touch || smallScreen || cores <= 4 || lowMemory) return "low";
  if (cores <= 8) return "medium";
  return "high";
}

const STORAGE_KEY = "gcw_quality";

export function loadQualitySetting(): "auto" | QualityTier {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "auto" || stored === "low" || stored === "medium" || stored === "high") return stored;
  return "auto";
}

export function saveQualitySetting(value: "auto" | QualityTier) {
  localStorage.setItem(STORAGE_KEY, value);
}

export function resolveQuality(setting: "auto" | QualityTier): QualityTier {
  return setting === "auto" ? detectQuality() : setting;
}
