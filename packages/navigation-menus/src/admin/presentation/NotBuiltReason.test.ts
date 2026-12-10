import { describe, it, expect } from "vitest";
import { NotBuiltReason } from "./NotBuiltReason.js";
import type { NotBuiltReasonInput } from "./NotBuiltReason.js";
import { SHARED_REASONS } from "./sharedReasons.js";

const input = (overrides: Partial<NotBuiltReasonInput> = {}): NotBuiltReasonInput => ({
    hasPublished: false,
    status: "draft",
    isCopy: false,
    syncMode: null,
    flagged: 0,
    duplicating: false,
    slugConflict: false,
    stopped: false,
    ...overrides
});

const reason = (overrides: Partial<NotBuiltReasonInput> = {}): string | null =>
    NotBuiltReason.from(input(overrides)).toString();

describe("NotBuiltReason", () => {
    it("rule 1: a duplicating group", () => {
        expect(reason({ duplicating: true })).toBe(SHARED_REASONS.duplicating);
    });

    it("rule 2: an unpublished menu", () => {
        expect(reason({ status: "unpublished" })).toBe(
            "This menu is unpublished, so the website no longer gets it."
        );
    });

    it("rule 3: a copy publishing when translated, with flagged nodes", () => {
        expect(reason({ isCopy: true, syncMode: "publishWhenTranslated", flagged: 3 })).toBe(
            "Only published menus are built. This copy publishes by itself once every node is translated (3 left)."
        );
    });

    it("rule 4: a copy that publishes by itself after its next sync", () => {
        const text =
            "Only published menus are built. This copy publishes by itself after its next sync. Publish it to build it now.";
        expect(reason({ isCopy: true, syncMode: "publish" })).toBe(text);
        expect(reason({ isCopy: true, syncMode: "publishWhenTranslated" })).toBe(text);
    });

    it("rule 5: a copy in a draft or manual mode", () => {
        const text =
            "Only published menus are built. Publish this copy, or switch it to a publishing sync mode.";
        expect(reason({ isCopy: true, syncMode: "draft" })).toBe(text);
        expect(reason({ isCopy: true, syncMode: "manual" })).toBe(text);
    });

    it("rule 6: any other menu that is not published", () => {
        const text = "Only published menus are built. Publish this menu.";
        expect(reason()).toBe(text);
        expect(reason({ isCopy: true, syncMode: null })).toBe(text);
    });

    it("rule 7: a published menu with an identifier in use", () => {
        expect(reason({ hasPublished: true, slugConflict: true })).toBe(
            "The identifier is in use by another menu, so nothing is built. Change the identifier."
        );
    });

    it("rule 8: a published menu whose last build stopped", () => {
        expect(reason({ hasPublished: true, stopped: true })).toBe(
            "The last build stopped before this menu was built. Rebuild it."
        );
    });

    it("rule 9: a published menu waiting for its first build", () => {
        expect(reason({ hasPublished: true })).toBe(
            "Waiting for the first build. Rebuild if this stays."
        );
    });

    it("keeps the first-match order", () => {
        expect(reason({ duplicating: true, hasPublished: true, slugConflict: true })).toBe(
            SHARED_REASONS.duplicating
        );
        expect(reason({ duplicating: true, status: "unpublished" })).toBe(
            SHARED_REASONS.duplicating
        );
        expect(reason({ hasPublished: true, slugConflict: true, stopped: true })).toContain(
            "identifier"
        );
        expect(reason({ status: "unpublished", isCopy: true, syncMode: "draft" })).toContain(
            "unpublished"
        );
    });

    it("sums the nodes needing or missing a translation", () => {
        expect(NotBuiltReason.flagged({ needsTranslation: 2, missingTranslation: 3 })).toBe(5);
        expect(NotBuiltReason.flagged(null)).toBe(0);
        expect(NotBuiltReason.flagged(undefined)).toBe(0);
    });
});
