import { describe, expect, it } from "vitest";
import {
  DEMO_SESSION_UID,
  isRestorableDemoSession,
  pickWhitelistedProfileUpdates,
  pickWhitelistedProgressEntry,
} from "../utils/profileFields";

describe("auth profile field whitelist", () => {
  it("keeps allowed profile fields and drops privileged extras", () => {
    expect(
      pickWhitelistedProfileUpdates({
        displayName: "  Ada  ",
        photoURL: "https://example.com/ada.png",
        role: "admin",
        isPremium: true,
        preferences: { language: "en", theme: "dark", notifications: true, secret: "nope" },
        stats: { totalSessions: 3.8, totalPracticeTime: 12, lastPracticeDate: "2026-01-01", hacked: 1 },
      }),
    ).toEqual({
      displayName: "Ada",
      photoURL: "https://example.com/ada.png",
      preferences: { language: "en", theme: "dark", notifications: true },
      stats: { totalSessions: 3, totalPracticeTime: 12, lastPracticeDate: "2026-01-01" },
    });
  });

  it("rejects empty or non-object updates", () => {
    expect(pickWhitelistedProfileUpdates(null)).toEqual({});
    expect(pickWhitelistedProfileUpdates({ displayName: "   ", uid: "other-user" })).toEqual({});
  });

  it("restores only the known demo session", () => {
    expect(isRestorableDemoSession({ user: { isMock: true, uid: DEMO_SESSION_UID } })).toBe(true);
    expect(isRestorableDemoSession({ user: { isMock: true, uid: "someone-else" } })).toBe(false);
    expect(isRestorableDemoSession({ user: { isMock: false, uid: DEMO_SESSION_UID } })).toBe(false);
  });

  it("whitelists progress history fields before cloud sync", () => {
    expect(
      pickWhitelistedProgressEntry({
        timestamp: 1,
        transcript: "hello",
        score: 80,
        role: "admin",
        analysis: { pace: 120, injected: true },
      }),
    ).toEqual({
      timestamp: 1,
      transcript: "hello",
      score: 80,
      analysis: { pace: 120 },
    });
    expect(pickWhitelistedProgressEntry({ transcript: "missing timestamp" })).toBeNull();
  });
});
