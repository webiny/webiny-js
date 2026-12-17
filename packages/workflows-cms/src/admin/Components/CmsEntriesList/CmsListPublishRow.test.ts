// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContentEntry } from "@webiny/app-headless-cms-common/types/index.js";
import { CmsListPublishRow } from "./CmsListPublishRow.js";
import { ReviewState } from "@webiny/workflows/shared/review/ReviewState.js";

function createEntry(reviewState: ReviewState | null, status: string): CmsContentEntry {
    const workflow = reviewState === null ? null : { reviewState };

    return {
        id: "entry-1#0001",
        entryId: "entry-1",
        meta: { title: "Hello", status, version: 1, locked: false, system: { workflow } }
    } as unknown as CmsContentEntry;
}

describe("CmsListPublishRow.fromEntry", () => {
    it("reads the review state and the status of an entry", () => {
        expect(CmsListPublishRow.fromEntry(createEntry(ReviewState.Approved, "published"))).toEqual(
            {
                reviewState: ReviewState.Approved,
                isPublished: true,
                isUnpublished: false
            }
        );
    });

    it("reads an unpublished entry with no review", () => {
        expect(CmsListPublishRow.fromEntry(createEntry(null, "unpublished"))).toEqual({
            reviewState: null,
            isPublished: false,
            isUnpublished: true
        });
    });
});
