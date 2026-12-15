// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { JsonSchema } from "@webiny/app-admin/features/formModel/jsonSchema/JsonSchema.js";
import { SettingsSchema } from "./SettingsSchema.js";

describe("getUserSettingKeys (R271, R285)", () => {
    it("lists the top-level settings that carry the user ui hint", () => {
        const schema: JsonSchema = {
            type: "object",
            properties: {
                owner: { type: "string", ui: "user" },
                url: { type: "string" },
                backup: { type: "string", ui: "user" }
            }
        };

        expect(SettingsSchema.userKeys(schema)).toEqual(["owner", "backup"]);
    });

    it("is empty for no schema, no properties and other hints", () => {
        expect(SettingsSchema.userKeys(null)).toEqual([]);
        expect(SettingsSchema.userKeys({ type: "object" })).toEqual([]);
        expect(
            SettingsSchema.userKeys({
                type: "object",
                properties: { who: { type: "string", ui: "team" } }
            })
        ).toEqual([]);
    });
});

describe("getTeamSettingKeys (R271, R284)", () => {
    it("lists the top-level settings that carry the team ui hint", () => {
        const schema: JsonSchema = {
            type: "object",
            properties: {
                owner: { type: "string", ui: "team" },
                url: { type: "string" },
                backup: { type: "string", ui: "team" }
            }
        };

        expect(SettingsSchema.teamKeys(schema)).toEqual(["owner", "backup"]);
    });

    it("is empty for no schema, no properties and other hints", () => {
        expect(SettingsSchema.teamKeys(null)).toEqual([]);
        expect(SettingsSchema.teamKeys({ type: "object" })).toEqual([]);
        expect(
            SettingsSchema.teamKeys({
                type: "object",
                properties: { who: { type: "string", ui: "user" } }
            })
        ).toEqual([]);
    });
});

describe("isNonEmptySettings", () => {
    it("is false for nothing entered", () => {
        expect(SettingsSchema.isNonEmpty(undefined)).toBe(false);
        expect(SettingsSchema.isNonEmpty(null)).toBe(false);
        expect(SettingsSchema.isNonEmpty({})).toBe(false);
        expect(SettingsSchema.isNonEmpty({ url: "", tags: [], nested: { a: null } })).toBe(false);
    });

    it("is true when any value is entered, also false and 0", () => {
        expect(SettingsSchema.isNonEmpty({ url: "https://x.test" })).toBe(true);
        expect(SettingsSchema.isNonEmpty({ enabled: false })).toBe(true);
        expect(SettingsSchema.isNonEmpty({ timeout: 0 })).toBe(true);
        expect(SettingsSchema.isNonEmpty({ nested: { a: ["x"] } })).toBe(true);
    });
});
