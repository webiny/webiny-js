// @vitest-environment jsdom
import React from "react";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DiContainerProvider } from "@webiny/app";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { CompositionProvider } from "@webiny/react-composition";
import { Page } from "@webiny/app-website-builder/domain/Page/index.js";
import { WbPageStatus } from "@webiny/app-website-builder/constants.js";
import { GetPageGraphQLFieldSelection } from "@webiny/app-website-builder/features/pages/getPage/abstractions.js";
import { ListPagesGraphQLFieldSelection } from "@webiny/app-website-builder/features/pages/listPages/abstractions.js";
import { FullPageCache } from "@webiny/app-website-builder/features/pages/shared/abstractions.js";
import { PageListCache } from "@webiny/app-website-builder/features/pages/shared/abstractions.js";
import { TableRowMapper as TableRowMapperAbstraction } from "@webiny/app-website-builder/presentation/pages/PageList/components/Table/abstractions.js";
import { TableRowMapper as BaseTableRowMapper } from "@webiny/app-website-builder/presentation/pages/PageList/components/Table/TableRowMapper.js";
import { SystemWorkflow } from "@webiny/workflows/shared/review/SystemWorkflow.js";
import type { IReviewCacheWriter } from "@webiny/workflows/admin/review/cache/IReviewCacheWriter.js";
import { ReviewCacheWriter } from "@webiny/workflows/admin/review/cache/abstractions.js";
import { ReviewCacheSyncHandler } from "@webiny/workflows/admin/review/cache/ReviewCacheSyncHandler.js";
import { ReviewChangedEvent } from "@webiny/workflows/admin/review/events/ReviewChangedEvent.js";
import { ReviewChangedHandler } from "@webiny/workflows/admin/review/events/ReviewChangedHandler.js";
import { createReview } from "@webiny/workflows/admin/review/testing/reviewFixtures.js";
import "~/admin/types.js";
import { WebsiteBuilderWorkflows } from "~/admin/index.js";
import { ReviewState } from "@webiny/workflows/shared/review/ReviewState.js";
import { StepState } from "@webiny/workflows/shared/review/StepState.js";

const flags = vi.hoisted(() => {
    return { enabled: true };
});

vi.mock("@webiny/app-admin", async importOriginal => {
    const actual = await importOriginal<typeof import("@webiny/app-admin")>();
    return { ...actual, useFeatureFlags: () => ({ isEnabled: () => flags.enabled }) };
});

vi.mock("~/admin/Routes/index.js", () => {
    return { WebsiteBuilderWorkflowsMenu: () => null };
});

vi.mock("~/admin/Components/PagesList/index.js", () => {
    return { PagesList: () => null };
});

vi.mock("~/admin/Components/ContentReviews/WbContentReviews.js", () => {
    return { WbContentReviews: () => null };
});

const createPage = (id: string, entryId: string): Page => {
    return Page.create({ id, entryId, status: WbPageStatus.Draft });
};

const mountRoot = (enabled: boolean) => {
    flags.enabled = enabled;
    const listCache = new ListCache<Page>("entryId");
    const fullCache = new ListCache<Page>("id");
    listCache.addItems([createPage("page-1#0001", "page-1"), createPage("page-2#0001", "page-2")]);
    fullCache.addItems([createPage("page-1#0001", "page-1")]);

    const container = new Container();
    container.register(BaseTableRowMapper);
    // The workflows engine registers the shared handler once, outside the app.
    container.register(ReviewCacheSyncHandler);
    container.registerInstance(PageListCache, listCache);
    container.registerInstance(FullPageCache, fullCache);

    render(
        <DiContainerProvider container={container}>
            <CompositionProvider>
                <WebsiteBuilderWorkflows />
            </CompositionProvider>
        </DiContainerProvider>
    );

    return { container, listCache, fullCache };
};

const createInProgressPage = (): Page => {
    return Page.create({
        id: "page-1#0001",
        entryId: "page-1",
        status: WbPageStatus.Draft,
        system: {
            workflow: {
                workflowId: "workflow-1",
                reviewState: ReviewState.InProgress,
                stepId: "step-1",
                stepName: "Legal",
                stepState: StepState.InReview
            }
        }
    });
};

describe("Website Builder page list glue from the composition root", () => {
    afterEach(() => {
        cleanup();
    });

    it("flag on: both field selections ask for system.workflow", () => {
        const { container } = mountRoot(true);

        const listSelections = container.resolveAll(ListPagesGraphQLFieldSelection);
        const getSelections = container.resolveAll(GetPageGraphQLFieldSelection);

        expect(listSelections).toHaveLength(1);
        expect(getSelections).toHaveLength(1);
        expect(listSelections[0].getSelection()[0]).toContain("reviewState");
        expect(getSelections[0].getSelection()[0]).toContain("reviewState");
    });

    it("flag on: rows of pages in review are not selectable", () => {
        const { container } = mountRoot(true);
        const mapper = container.resolve(TableRowMapperAbstraction);

        const row = mapper.fromPage(createInProgressPage());

        expect(row.$selectable).toBe(false);
    });

    it("flag on: a review change updates the page row through the shared handler and the writer", async () => {
        const { container, listCache, fullCache } = mountRoot(true);
        const handlers = container.resolveAll(ReviewChangedHandler);
        expect(handlers).toHaveLength(1);
        const review = createReview({
            namespace: "wb.page",
            targetId: "page-1",
            targetRevisionId: "page-1#0001",
            state: ReviewState.InProgress
        });
        const expected = SystemWorkflow.fromReview(review);
        expect(expected).not.toBeNull();

        await handlers[0].handle(
            new ReviewChangedEvent({
                namespace: "wb.page",
                targetId: "page-1",
                targetRevisionId: "page-1#0001",
                review
            })
        );

        const home = listCache.getItems().find(page => page.entryId === "page-1");
        const other = listCache.getItems().find(page => page.entryId === "page-2");
        const full = fullCache.getItems().find(page => page.id === "page-1#0001");
        expect(home?.system?.workflow).toEqual(expected);
        expect(full?.system?.workflow).toEqual(expected);
        expect(other?.system).toBeNull();

        await handlers[0].handle(
            new ReviewChangedEvent({
                namespace: "wb.page",
                targetId: "page-1",
                targetRevisionId: "page-1#0001",
                review: null
            })
        );

        const cleared = listCache.getItems().find(page => page.entryId === "page-1");
        expect(cleared?.system?.workflow).toBeNull();
    });

    it("flag on: the shared handler hands each namespace to the writer that handles it (R237)", async () => {
        const { container, listCache } = mountRoot(true);
        const otherWrite = vi.fn();
        const otherWriter: IReviewCacheWriter = {
            canHandle: namespace => namespace === "cms.article",
            write: otherWrite
        };
        container.registerInstance(ReviewCacheWriter, otherWriter);
        const handlers = container.resolveAll(ReviewChangedHandler);
        expect(handlers).toHaveLength(1);
        const pageReview = createReview({
            namespace: "wb.page",
            targetId: "page-1",
            targetRevisionId: "page-1#0001",
            state: ReviewState.InProgress
        });
        const entryReview = createReview({
            namespace: "cms.article",
            targetId: "entry-1",
            targetRevisionId: "entry-1#0001",
            state: ReviewState.InProgress
        });

        for (const handler of handlers) {
            await handler.handle(
                new ReviewChangedEvent({
                    namespace: "wb.page",
                    targetId: "page-1",
                    targetRevisionId: "page-1#0001",
                    review: pageReview
                })
            );
        }
        const home = listCache.getItems().find(page => page.entryId === "page-1");
        expect(home?.system?.workflow).toEqual(SystemWorkflow.fromReview(pageReview));
        expect(otherWrite).not.toHaveBeenCalled();

        for (const handler of handlers) {
            await handler.handle(
                new ReviewChangedEvent({
                    namespace: "cms.article",
                    targetId: "entry-1",
                    targetRevisionId: "entry-1#0001",
                    review: entryReview
                })
            );
        }
        expect(otherWrite).toHaveBeenCalledTimes(1);
        const stillHome = listCache.getItems().find(page => page.entryId === "page-1");
        expect(stillHome?.system?.workflow).toEqual(SystemWorkflow.fromReview(pageReview));
    });

    it("flag on: a review of another namespace is ignored", async () => {
        const { container, listCache } = mountRoot(true);
        const handlers = container.resolveAll(ReviewChangedHandler);
        const review = createReview({
            namespace: "cms.article",
            targetId: "page-1",
            targetRevisionId: "page-1#0001"
        });

        await handlers[0].handle(
            new ReviewChangedEvent({
                namespace: "cms.article",
                targetId: "page-1",
                targetRevisionId: "page-1#0001",
                review
            })
        );

        const home = listCache.getItems().find(page => page.entryId === "page-1");
        expect(home?.system).toBeNull();
    });

    it("flag off: nothing is registered and rows stay selectable", () => {
        const { container } = mountRoot(false);

        expect(container.resolveAll(ListPagesGraphQLFieldSelection)).toHaveLength(0);
        expect(container.resolveAll(GetPageGraphQLFieldSelection)).toHaveLength(0);
        expect(container.resolveAll(ReviewCacheWriter)).toHaveLength(0);
        const mapper = container.resolve(TableRowMapperAbstraction);
        const row = mapper.fromPage(createInProgressPage());
        expect(row.$selectable).toBe(true);
    });
});
