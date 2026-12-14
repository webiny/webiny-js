// @vitest-environment jsdom
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { ContentEntriesCacheProvider as ContentEntriesCacheProviderAbstraction } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/ContentEntriesCacheProvider.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms-common/types/index.js";
import { ReviewState } from "@webiny/workflows/admin/review/domain/ReviewState.js";
import { StepState } from "@webiny/workflows/admin/review/domain/StepState.js";
import { SystemWorkflow } from "@webiny/workflows/admin/review/domain/SystemWorkflow.js";
import type { SystemWorkflowValue } from "@webiny/workflows/admin/review/domain/types.js";
import { ReviewChangedEvent } from "@webiny/workflows/admin/review/events/ReviewChangedEvent.js";
import { ReviewChangedHandler } from "@webiny/workflows/admin/review/events/ReviewChangedHandler.js";
import { ReviewCacheSyncHandler } from "@webiny/workflows/admin/review/cache/ReviewCacheSyncHandler.js";
import { createReview } from "@webiny/workflows/admin/review/testing/reviewFixtures.js";
import { CmsReviewCacheWriter as Abstraction } from "~/admin/features/cache/abstractions.js";
import { CmsReviewCacheWriter } from "~/admin/features/cache/CmsReviewCacheWriter.js";
import { CmsReviewCacheSyncHandler } from "~/admin/features/cache/CmsReviewCacheSyncHandler.js";

const WORKFLOW: SystemWorkflowValue = {
    workflowId: "wf-1",
    reviewState: ReviewState.InProgress,
    stepId: "step-1",
    stepName: "Legal review",
    stepState: StepState.InReview
};

function createEntry(
    entryId: string,
    system: Record<string, unknown> | undefined,
    version = 1
): CmsContentEntry {
    return {
        id: `${entryId}#000${version}`,
        entryId,
        meta: { title: entryId, status: "draft", version: 1, locked: false, system }
    } as unknown as CmsContentEntry;
}

function getSystem(entry: CmsContentEntry | undefined): unknown {
    return (entry?.meta as unknown as { system?: unknown }).system;
}

let container: Container;

function seedCache(modelId: string, entries: CmsContentEntry[]): void {
    const provider = container.resolve(ContentEntriesCacheProviderAbstraction);
    provider.get(modelId).setItems(entries);
}

function readCache(modelId: string, entryId: string): CmsContentEntry | undefined {
    const provider = container.resolve(ContentEntriesCacheProviderAbstraction);
    return provider.get(modelId).getItem(entry => entry.entryId === entryId);
}

beforeEach(() => {
    container = new Container();
    container.register(ContentEntriesCacheProvider).inSingletonScope();
    container.register(CmsReviewCacheWriter);
    container.register(CmsReviewCacheSyncHandler);
});

describe("CmsReviewCacheWriter", () => {
    it("handles CMS namespaces only", () => {
        const writer = container.resolve(Abstraction);

        expect(writer.canHandle("cms.article")).toBe(true);
        expect(writer.canHandle("wb.page")).toBe(false);
        expect(writer.canHandle("cms")).toBe(false);
    });

    it("writes meta.system.workflow into the matching entry only", () => {
        seedCache("article", [
            createEntry("entry-1", undefined),
            createEntry("entry-2", undefined)
        ]);
        const writer = container.resolve(Abstraction);

        writer.write(
            { namespace: "cms.article", targetId: "entry-1", targetRevisionId: "entry-1#0001" },
            WORKFLOW
        );

        expect(getSystem(readCache("article", "entry-1"))).toEqual({ workflow: WORKFLOW });
        expect(getSystem(readCache("article", "entry-2"))).toBeUndefined();
    });

    it("keeps the other meta fields and the other system keys", () => {
        seedCache("article", [createEntry("entry-1", { other: "kept", workflow: null })]);
        const writer = container.resolve(Abstraction);

        writer.write(
            { namespace: "cms.article", targetId: "entry-1", targetRevisionId: "entry-1#0001" },
            WORKFLOW
        );

        const entry = readCache("article", "entry-1");
        expect(getSystem(entry)).toEqual({ other: "kept", workflow: WORKFLOW });
        expect(entry?.meta.title).toBe("entry-1");
        expect(entry?.meta.status).toBe("draft");
    });

    it("clears the workflow when the review is gone", () => {
        seedCache("article", [createEntry("entry-1", { workflow: WORKFLOW })]);
        const writer = container.resolve(Abstraction);

        writer.write(
            { namespace: "cms.article", targetId: "entry-1", targetRevisionId: "entry-1#0001" },
            null
        );

        expect(getSystem(readCache("article", "entry-1"))).toEqual({ workflow: null });
    });

    it("a write with the same summary does not update the cache", () => {
        seedCache("article", [createEntry("entry-1", { workflow: WORKFLOW })]);
        const provider = container.resolve(ContentEntriesCacheProviderAbstraction);
        const updateItems = vi.spyOn(provider.get("article"), "updateItems");
        const writer = container.resolve(Abstraction);

        writer.write(
            { namespace: "cms.article", targetId: "entry-1", targetRevisionId: "entry-1#0001" },
            { ...WORKFLOW }
        );

        expect(updateItems).not.toHaveBeenCalled();
    });

    it("an older revision does not mark the latest row", () => {
        seedCache("article", [createEntry("entry-1", undefined, 2)]);
        const writer = container.resolve(Abstraction);

        writer.write(
            { namespace: "cms.article", targetId: "entry-1", targetRevisionId: "entry-1#0001" },
            WORKFLOW
        );

        expect(getSystem(readCache("article", "entry-1"))).toBeUndefined();
    });

    it("does not touch the cache of another model", () => {
        seedCache("article", [createEntry("entry-1", undefined)]);
        seedCache("page", [createEntry("entry-1", undefined)]);
        const writer = container.resolve(Abstraction);

        writer.write(
            { namespace: "cms.article", targetId: "entry-1", targetRevisionId: "entry-1#0001" },
            WORKFLOW
        );

        expect(getSystem(readCache("page", "entry-1"))).toBeUndefined();
    });
});

describe("CmsReviewCacheSyncHandler", () => {
    function resolveHandler() {
        const handlers = container.resolveAll(ReviewChangedHandler);
        expect(handlers).toHaveLength(1);
        return handlers[0];
    }

    it("is registered as a subclass of the shared handler", () => {
        const handler = resolveHandler();

        expect(handler).toBeInstanceOf(ReviewCacheSyncHandler);
        expect(handler.constructor).not.toBe(ReviewCacheSyncHandler);
    });

    it("stores SystemWorkflow.fromReview of the changed review", async () => {
        seedCache("article", [createEntry("entry-1", undefined)]);
        const review = createReview({ namespace: "cms.article" });
        const expected = SystemWorkflow.fromReview(review);
        const event = new ReviewChangedEvent({
            namespace: "cms.article",
            targetId: "entry-1",
            targetRevisionId: "entry-1#0001",
            review
        });

        await resolveHandler().handle(event);

        expect(expected).not.toBeNull();
        expect(expected?.workflowId).toBe(review.workflowId);
        expect(getSystem(readCache("article", "entry-1"))).toEqual({ workflow: expected });
    });

    it("clears the workflow when the event carries no review", async () => {
        seedCache("article", [createEntry("entry-1", { workflow: WORKFLOW })]);
        const event = new ReviewChangedEvent({
            namespace: "cms.article",
            targetId: "entry-1",
            targetRevisionId: "entry-1#0001",
            review: null
        });

        await resolveHandler().handle(event);

        expect(getSystem(readCache("article", "entry-1"))).toEqual({ workflow: null });
    });

    it("ignores another app's namespace", async () => {
        seedCache("article", [createEntry("entry-1", undefined)]);
        const event = new ReviewChangedEvent({
            namespace: "wb.page",
            targetId: "entry-1",
            targetRevisionId: "entry-1#0001",
            review: createReview({ namespace: "wb.page" })
        });

        await resolveHandler().handle(event);

        expect(getSystem(readCache("article", "entry-1"))).toBeUndefined();
    });
});
