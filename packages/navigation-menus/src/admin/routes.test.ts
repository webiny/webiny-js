// @vitest-environment jsdom
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Routes } from "./routes.js";

interface ParamsParseResult {
    success: boolean;
    data?: Record<string, unknown>;
}

interface ParamsSchema {
    safeParse(value: unknown): ParamsParseResult;
}

// Route.params is typed as the inferred params but holds the zod schema at runtime.
const editorSchema = Routes.Editor.params as unknown as ParamsSchema;

describe("NavigationMenus routes", () => {
    it("uses the expected paths", () => {
        expect(Routes.List.path).toBe("/navigation/menus");
        expect(Routes.Editor.path).toBe("/navigation/menus/editor");
        expect(Routes.Settings.path).toBe("/navigation/settings");
    });

    it("editor accepts menuId with and without language", () => {
        expect(editorSchema.safeParse({ menuId: "m1", language: "de" }).success).toBe(true);
        expect(editorSchema.safeParse({ menuId: "m1" }).success).toBe(true);
    });

    it("editor accepts an optional revision", () => {
        const result = editorSchema.safeParse({ menuId: "m1", revision: "m1#0002" });
        expect(result.success).toBe(true);
        expect(result.data?.revision).toBe("m1#0002");
    });

    it("editor accepts drawer settings and rejects other drawers", () => {
        const result = editorSchema.safeParse({ menuId: "m1", drawer: "settings" });
        expect(result.success).toBe(true);
        expect(result.data?.drawer).toBe("settings");
        expect(editorSchema.safeParse({ menuId: "m1", drawer: "revisions" }).success).toBe(false);
    });

    it("editor rejects missing menuId", () => {
        expect(editorSchema.safeParse({}).success).toBe(false);
    });
});
