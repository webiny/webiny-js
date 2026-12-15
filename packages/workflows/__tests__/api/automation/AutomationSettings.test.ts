import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import zod from "zod";
import { AutomationSettings } from "~/api/domain/automation/AutomationSettings.js";
import { TestAutomationDefinition } from "~tests/api/__helpers/TestAutomationDefinition.js";

const settingsSchema = new TestAutomationDefinition().settingsSchema;

describe("AutomationSettings.parse", () => {
    it("returns the parsed settings with defaults applied", () => {
        const result = AutomationSettings.parse(settingsSchema, {});

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ mode: "approve" });
    });

    it("keeps valid values", () => {
        const result = AutomationSettings.parse(settingsSchema, {
            mode: "reject",
            comment: "Needs a second look."
        });

        expect(result.value).toEqual({ mode: "reject", comment: "Needs a second look." });
    });

    it("fails with the first issue as '<path>: <message>'", () => {
        const result = AutomationSettings.parse(settingsSchema, {
            mode: "explode"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error).toMatch(/^mode: .+/);
    });

    it("dot-joins a nested path", () => {
        const nested = zod.object({ target: zod.object({ url: zod.url() }) });

        const result = AutomationSettings.parse(nested, { target: { url: "nope" } });

        expect(result.error).toMatch(/^target\.url: .+/);
    });

    it("omits the path when the issue has none", () => {
        const result = AutomationSettings.parse(zod.string(), 42);

        expect(result.isFail()).toBe(true);
        expect(result.error).toMatch(/expected string/);
        expect(result.error).not.toMatch(/^: /);
    });
});

describe("AutomationSettings.issueIn", () => {
    it("returns the parsed settings with defaults applied", () => {
        const { settingsSchema } = new TestAutomationDefinition();

        const result = AutomationSettings.issueIn(settingsSchema, {});

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ mode: "approve" });
    });

    it("keeps valid values", () => {
        const { settingsSchema } = new TestAutomationDefinition();

        const result = AutomationSettings.issueIn(settingsSchema, {
            mode: "reject",
            comment: "Needs a second look."
        });

        expect(result.value).toEqual({ mode: "reject", comment: "Needs a second look." });
    });

    it("fails with the first issue as a path and a message", () => {
        const { settingsSchema } = new TestAutomationDefinition();

        const result = AutomationSettings.issueIn(settingsSchema, { mode: "explode" });

        expect(result.isFail()).toBe(true);
        expect(result.error.path).toBe("mode");
        expect(result.error.message).toMatch(/.+/);
        expect(Object.keys(result.error).sort()).toEqual(["message", "path"]);
    });

    it("dot-joins a nested path", () => {
        const schema = zod.object({ target: zod.object({ url: zod.url() }) });

        const result = AutomationSettings.issueIn(schema, { target: { url: "nope" } });

        expect(result.error.path).toBe("target.url");
    });

    it("gives an empty path when the issue has none", () => {
        const result = AutomationSettings.issueIn(zod.string(), 42);

        expect(result.isFail()).toBe(true);
        expect(result.error.path).toBe("");
        expect(result.error.message).toMatch(/expected string/);
    });
});
