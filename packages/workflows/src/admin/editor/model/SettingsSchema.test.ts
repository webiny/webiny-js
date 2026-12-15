// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { JsonSchema } from "@webiny/app-admin/features/formModel/jsonSchema/JsonSchema.js";
import { createWebhookAutomation } from "~/admin/editor/testing/draftFixtures.js";
import { SettingsSchema } from "./SettingsSchema.js";

describe("getUserSettingKeys", () => {
    it("lists the top-level settings that carry the user ui hint", () => {
        const schema: JsonSchema = {
            type: "object",
            properties: {
                owner: { type: "string", ui: "user" },
                url: { type: "string" },
                backup: { type: "string", ui: "user" }
            }
        };

        expect(SettingsSchema.read(schema).userKeys()).toEqual(["owner", "backup"]);
    });

    it("is empty for no schema, no properties and other hints", () => {
        expect(SettingsSchema.read(null).userKeys()).toEqual([]);
        expect(SettingsSchema.read({ type: "object" }).userKeys()).toEqual([]);
        const teamOnly: JsonSchema = {
            type: "object",
            properties: { who: { type: "string", ui: "team" } }
        };
        expect(SettingsSchema.read(teamOnly).userKeys()).toEqual([]);
    });
});

describe("getTeamSettingKeys", () => {
    it("lists the top-level settings that carry the team ui hint", () => {
        const schema: JsonSchema = {
            type: "object",
            properties: {
                owner: { type: "string", ui: "team" },
                url: { type: "string" },
                backup: { type: "string", ui: "team" }
            }
        };

        expect(SettingsSchema.read(schema).teamKeys()).toEqual(["owner", "backup"]);
    });

    it("is empty for no schema, no properties and other hints", () => {
        expect(SettingsSchema.read(null).teamKeys()).toEqual([]);
        expect(SettingsSchema.read({ type: "object" }).teamKeys()).toEqual([]);
        const userOnly: JsonSchema = {
            type: "object",
            properties: { who: { type: "string", ui: "user" } }
        };
        expect(SettingsSchema.read(userOnly).teamKeys()).toEqual([]);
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

describe("description", () => {
    it("reads the top-level description", () => {
        const schema = createWebhookAutomation().settingsSchema;

        expect(SettingsSchema.read(schema).description()).toBe(
            "Sends the review and content to a URL when this step is reached."
        );
    });

    it("is null for no schema, no description or a blank one", () => {
        expect(SettingsSchema.read(null).description()).toBeNull();
        expect(SettingsSchema.read({ type: "object" }).description()).toBeNull();
        expect(SettingsSchema.read({ type: "object", description: "" }).description()).toBeNull();
    });
});

describe("hasTeamSetting", () => {
    it("is true when a top-level setting carries the team ui hint", () => {
        const schema: JsonSchema = {
            type: "object",
            properties: { owner: { type: "string", ui: "team" }, url: { type: "string" } }
        };

        expect(SettingsSchema.read(schema).hasTeamSetting()).toBe(true);
    });

    it("is false for a schema without it, no schema or an odd schema", () => {
        const webhook = createWebhookAutomation().settingsSchema;

        expect(SettingsSchema.read(webhook).hasTeamSetting()).toBe(false);
        expect(SettingsSchema.read(null).hasTeamSetting()).toBe(false);
        expect(SettingsSchema.read({ type: "string" }).hasTeamSetting()).toBe(false);
    });
});

describe("hasUserSetting", () => {
    it("is true when a top-level setting carries the user ui hint", () => {
        const schema: JsonSchema = {
            type: "object",
            properties: { owner: { type: "string", ui: "user" } }
        };

        expect(SettingsSchema.read(schema).hasUserSetting()).toBe(true);
    });

    it("is false for no schema and for settings without the hint", () => {
        const teamOnly: JsonSchema = {
            type: "object",
            properties: { owner: { type: "string", ui: "team" } }
        };

        expect(SettingsSchema.read(null).hasUserSetting()).toBe(false);
        expect(SettingsSchema.read(teamOnly).hasUserSetting()).toBe(false);
    });
});
