const PROFILE_STRING_FIELDS = ["displayName", "photoURL"] as const;
const PROGRESS_FIELDS = [
  "id",
  "timestamp",
  "sentiment",
  "transcript",
  "score",
  "feedback",
  "date",
  "analysis",
] as const;
const ANALYSIS_FIELDS = [
  "pace",
  "fillerWords",
  "vocabulary",
  "repetition",
  "suggestions",
] as const;

export interface WhitelistedProfileUpdates {
  displayName?: string;
  photoURL?: string;
  preferences?: {
    language?: string;
    theme?: string;
    notifications?: boolean;
  };
  stats?: {
    totalSessions?: number;
    totalPracticeTime?: number;
    lastPracticeDate?: string | null;
  };
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const asTrimmedString = (value: unknown, maxLength: number): string | undefined => {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return undefined;
  return trimmed;
};

const pickPreferences = (value: unknown): WhitelistedProfileUpdates["preferences"] => {
  if (!isPlainObject(value)) return undefined;
  const preferences: NonNullable<WhitelistedProfileUpdates["preferences"]> = {};
  if (typeof value.language === "string" && value.language.trim()) {
    preferences.language = value.language.trim().slice(0, 16);
  }
  if (typeof value.theme === "string" && value.theme.trim()) {
    preferences.theme = value.theme.trim().slice(0, 32);
  }
  if (typeof value.notifications === "boolean") {
    preferences.notifications = value.notifications;
  }
  return Object.keys(preferences).length ? preferences : undefined;
};

const pickStats = (value: unknown): WhitelistedProfileUpdates["stats"] => {
  if (!isPlainObject(value)) return undefined;
  const stats: NonNullable<WhitelistedProfileUpdates["stats"]> = {};
  if (typeof value.totalSessions === "number" && Number.isFinite(value.totalSessions)) {
    stats.totalSessions = Math.max(0, Math.floor(value.totalSessions));
  }
  if (typeof value.totalPracticeTime === "number" && Number.isFinite(value.totalPracticeTime)) {
    stats.totalPracticeTime = Math.max(0, value.totalPracticeTime);
  }
  if (value.lastPracticeDate === null || typeof value.lastPracticeDate === "string") {
    stats.lastPracticeDate = value.lastPracticeDate;
  }
  return Object.keys(stats).length ? stats : undefined;
};

/** Drop unknown keys so a client cannot write arbitrary Firestore profile fields. */
export function pickWhitelistedProfileUpdates(
  updates: Record<string, unknown> | null | undefined,
): WhitelistedProfileUpdates {
  if (!updates) return {};
  const next: WhitelistedProfileUpdates = {};
  for (const field of PROFILE_STRING_FIELDS) {
    const value = asTrimmedString(updates[field], field === "photoURL" ? 2048 : 80);
    if (value) next[field] = value;
  }
  const preferences = pickPreferences(updates.preferences);
  if (preferences) next.preferences = preferences;
  const stats = pickStats(updates.stats);
  if (stats) next.stats = stats;
  return next;
}

const pickAnalysis = (value: unknown): Record<string, number> | null | undefined => {
  if (value === null) return null;
  if (!isPlainObject(value)) return undefined;
  const analysis: Record<string, number> = {};
  for (const field of ANALYSIS_FIELDS) {
    const metric = value[field];
    if (typeof metric === "number" && Number.isFinite(metric)) {
      analysis[field] = metric;
    }
  }
  return analysis;
};

/** Allow-list progress fields before writing them to Firestore. */
export function pickWhitelistedProgressEntry(
  entry: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!entry) return null;
  const next: Record<string, unknown> = {};
  for (const field of PROGRESS_FIELDS) {
    if (!(field in entry)) continue;
    const value = entry[field];
    if (field === "analysis") {
      const analysis = pickAnalysis(value);
      if (analysis !== undefined) next.analysis = analysis;
      continue;
    }
    if (field === "timestamp" || field === "score") {
      if (typeof value === "number" && Number.isFinite(value)) next[field] = value;
      continue;
    }
    if (typeof value === "string") next[field] = value.slice(0, field === "transcript" ? 20_000 : 2_000);
  }
  if (typeof next.timestamp !== "number") return null;
  return next;
}

export const DEMO_SESSION_UID = "impression-demo-user";

export function isRestorableDemoSession(session: {
  user?: { isMock?: unknown; uid?: unknown };
}): boolean {
  return session.user?.isMock === true && session.user?.uid === DEMO_SESSION_UID;
}
