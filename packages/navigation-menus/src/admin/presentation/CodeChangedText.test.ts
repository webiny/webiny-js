import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CodeChanges } from "~/admin/domain/settings/CodeChanges.js";
import { CodeChangedText } from "./CodeChangedText.js";

const changes = (overrides: Partial<CodeChanges> = {}): CodeChanges => ({
    builtMenus: 3,
    outdatedMenus: 2,
    changes: [],
    truncated: false,
    ...overrides
});

describe("CodeChangedText", () => {
    it("writes one line per changed part and the counts line", () => {
        const text = CodeChangedText.from(
            changes({
                changes: [
                    { part: "nodeTypes", names: ["link", "page"] },
                    { part: "nodeFields", names: ["page.title"] },
                    { part: "settings", names: ["baseUrl"] },
                    { part: "contributions", names: ["cms:article", "wb:article", "wb:page"] }
                ]
            })
        );
        expect(text.lines()).toEqual([
            "Node types: link, page",
            "Node fields",
            "Settings",
            "2 of 3 menus were built with older code."
        ]);
    });

    it("leaves out parts that did not change", () => {
        const text = CodeChangedText.from(
            changes({ changes: [{ part: "settings", names: [] }], outdatedMenus: 1 })
        );
        expect(text.lines()).toEqual(["Settings", "1 of 3 menus were built with older code."]);
    });

    it("leaves out the content the menus use", () => {
        const text = CodeChangedText.from(
            changes({ changes: [{ part: "contributions", names: ["cms:article"] }] })
        );
        expect(text.lines()).toEqual(["2 of 3 menus were built with older code."]);
    });

    it("keeps the truncated line out of the lines and gives it as the note", () => {
        const text = CodeChangedText.from(changes({ truncated: true }));
        expect(text.lines()).toEqual(["2 of 3 menus were built with older code."]);
        expect(text.note()).toBe("Only the latest 500 builds were checked.");
    });

    it("has no note when the builds were not truncated", () => {
        expect(CodeChangedText.from(changes()).note()).toBeNull();
    });

    it("words the action with the outdated count", () => {
        expect(CodeChangedText.from(changes({ outdatedMenus: 3 })).action()).toBe(
            "Rebuild all 3 menus"
        );
    });
});
