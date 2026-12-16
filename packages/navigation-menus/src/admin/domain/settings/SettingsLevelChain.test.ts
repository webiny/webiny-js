import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SettingsLevelChain } from "./SettingsLevelChain.js";
import type { SettingsLevelValues } from "./SettingsLevelValues.js";

const MODEL_KEY = "cms.models.a.entryUrlTemplate";
const DEFAULT_KEY = "cms.entryUrlTemplate";

const menu = (values: Record<string, unknown>): SettingsLevelValues => ({
    level: "menu",
    language: null,
    values
});
const language = (values: Record<string, unknown>): SettingsLevelValues => ({
    level: "language",
    language: "de",
    values
});
const global = (values: Record<string, unknown>): SettingsLevelValues => ({
    level: "global",
    language: null,
    values
});

describe("SettingsLevelChain", () => {
    it("resolves the most specific level that owns the key", () => {
        const levels = [menu({ k: 1 }), language({ k: 2 }), global({ k: 3 })];
        const resolved = SettingsLevelChain.from(levels).resolve(["k"]);
        expect(resolved).toEqual({ key: "k", value: 1, level: levels[0] });
    });

    it("lets a language default win over a global per-model value", () => {
        const levels = [language({ [DEFAULT_KEY]: "/de/{slug}" }), global({ [MODEL_KEY]: "/m" })];
        const resolved = SettingsLevelChain.from(levels).resolve([MODEL_KEY, DEFAULT_KEY]);
        expect(resolved?.key).toBe(DEFAULT_KEY);
        expect(resolved?.level).toBe(levels[0]);
    });

    it("prefers the first key on one level", () => {
        const levels = [global({ [MODEL_KEY]: "/m", [DEFAULT_KEY]: "/d" })];
        const resolved = SettingsLevelChain.from(levels).resolve([MODEL_KEY, DEFAULT_KEY]);
        expect(resolved?.key).toBe(MODEL_KEY);
        expect(resolved?.value).toBe("/m");
    });

    it("does not treat inherited properties as owned", () => {
        const levels = [global({})];
        expect(SettingsLevelChain.from(levels).resolve(["toString"])).toBeNull();
    });

    it("owns a key whose value is undefined or null", () => {
        const levels = [menu({ k: null }), global({ k: 1 })];
        expect(SettingsLevelChain.from(levels).resolve(["k"])?.value).toBeNull();
    });

    it("returns null with no levels", () => {
        expect(SettingsLevelChain.from([]).resolve(["k"])).toBeNull();
    });

    it("marks only the winner as used and reports a null key for an empty level", () => {
        const levels = [menu({}), language({ k: 2 }), global({ k: 3 })];
        const entries = SettingsLevelChain.from(levels).entries(["k"]);
        expect(entries).toEqual([
            { level: levels[0], key: null, value: undefined, used: false },
            { level: levels[1], key: "k", value: 2, used: true },
            { level: levels[2], key: "k", value: 3, used: false }
        ]);
    });

    it("marks nothing used when no level owns a key", () => {
        const entries = SettingsLevelChain.from([global({})]).entries(["k"]);
        expect(entries.every(entry => !entry.used)).toBe(true);
    });
});
