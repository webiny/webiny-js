import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WriteSignature } from "~/admin/domain/WriteSignature.js";
import type { WrittenTarget } from "~/admin/domain/WriteSignature.js";

/*
 * The signal the timeline refreshes on. Every case here is an action the entry form can take that
 * produces a record. If one of them stopped changing the signature, saving would silently go back
 * to needing a page reload, which is the bug this exists to fix.
 */

const entry: WrittenTarget = {
    id: "abc#0002",
    savedOn: "2026-09-10T10:00:00.000Z",
    revisionSavedOn: "2026-09-10T10:00:00.000Z",
    revisionLastPublishedOn: null,
    meta: { status: "draft" }
};

const signature = (target: WrittenTarget | null | undefined): string => {
    return WriteSignature.of(target).toString();
};

describe("WriteSignature", () => {
    it("is stable when nothing changed", () => {
        const copy = { ...entry };

        expect(signature(entry)).toBe(signature(copy));
    });

    it("changes on an ordinary save", () => {
        const saved = { ...entry, revisionSavedOn: "2026-09-10T10:05:00.000Z" };

        expect(signature(saved)).not.toBe(signature(entry));
    });

    it("changes when a save creates a new revision", () => {
        // Saving a locked revision creates the next one, so the revision id moves.
        const next = { ...entry, id: "abc#0003" };

        expect(signature(next)).not.toBe(signature(entry));
    });

    it("changes on publish", () => {
        const published = { ...entry, meta: { status: "published" } };

        expect(signature(published)).not.toBe(signature(entry));
    });

    it("changes on unpublish", () => {
        const published = { ...entry, meta: { status: "published" } };
        const unpublished = { ...entry, meta: { status: "unpublished" } };

        expect(signature(unpublished)).not.toBe(signature(published));
    });

    it("changes on republish, where the status does not move", () => {
        // The one case status alone would miss: already published, published again.
        const published = {
            ...entry,
            meta: { status: "published" },
            revisionLastPublishedOn: "2026-09-10T11:00:00.000Z"
        };
        const republished = { ...published, revisionLastPublishedOn: "2026-09-10T12:00:00.000Z" };

        expect(signature(republished)).not.toBe(signature(published));
    });

    it("is an empty string for no entry, rather than something that flickers", () => {
        expect(signature(null)).toBe("");
        expect(signature(undefined)).toBe("");
    });

    it("tolerates an entry with none of the meta fields present", () => {
        const bare = { id: "abc#0001" };

        expect(() => WriteSignature.of(bare)).not.toThrow();
        expect(signature(bare)).not.toBe("");
    });
});
