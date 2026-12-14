// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { IReviewContentReloader } from "@webiny/workflows/admin/review/content/IReviewContentReloader.js";
import type { IReviewUnsavedChanges } from "@webiny/workflows/admin/review/content/IReviewUnsavedChanges.js";
import { createEntry } from "~/admin/testing/createEntry.js";
import { MODEL } from "~/admin/testing/models.js";
import { getCmsEntryReviewInitParams } from "./getCmsEntryReviewInitParams.js";

describe("getCmsEntryReviewInitParams", () => {
    it("builds the target and the context and carries the reloader, no use cases (R353)", () => {
        const contentReloader: IReviewContentReloader = { reload: vi.fn() };
        const unsavedChanges: IReviewUnsavedChanges = { getRequestBlockReason: () => null };
        const entry = createEntry({ status: "published" });

        const params = getCmsEntryReviewInitParams({
            model: MODEL,
            entry,
            canRequest: true,
            contentReloader,
            unsavedChanges
        });

        expect(params).not.toHaveProperty("useCases");
        expect(params.contentReloader).toBe(contentReloader);
        expect(params.unsavedChanges).toBe(unsavedChanges);
        expect(params.target).toEqual({
            namespace: "cms.article",
            targetRevisionId: "entry-1#0001"
        });
        expect(params.canRequest).toBe(true);
        expect(params.isPublished).toBe(true);
        expect(params.isUnpublished).toBe(false);
    });
});
