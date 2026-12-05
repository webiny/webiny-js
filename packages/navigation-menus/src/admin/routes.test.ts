// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { Routes } from "./routes.js";

interface ParamsSchema {
    safeParse(value: unknown): { success: boolean };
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

    it("editor rejects missing menuId", () => {
        expect(editorSchema.safeParse({}).success).toBe(false);
    });
});
