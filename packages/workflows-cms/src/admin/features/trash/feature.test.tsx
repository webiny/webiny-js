// @vitest-environment jsdom
import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { render } from "@testing-library/react";
import { Container } from "@webiny/di";
import { DiContainerProvider } from "@webiny/app/shared/di/DiContainerProvider.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { FeatureFlagsService } from "@webiny/app-admin/features/featureFlags/abstractions.js";
import { FeatureFlags } from "@webiny/feature-flags";
import { Result } from "@webiny/feature/admin";
import type { BaseError } from "@webiny/feature/admin";
import { DeleteEntryUseCase } from "@webiny/app-headless-cms/features/contentEntry/deleteEntry/abstractions.js";
import { DeleteEntryRevisionUseCase } from "@webiny/app-headless-cms/features/contentEntry/deleteEntryRevision/abstractions.js";
import { PermanentlyDeleteEntryUseCase } from "@webiny/app-headless-cms/features/contentEntry/permanentlyDeleteEntry/abstractions.js";
import { BulkDeletePresenter } from "@webiny/app-headless-cms/presentation/contentEntries/bulkActions/abstractions.js";
import { BulkDeleteEntriesByIdsUseCase } from "@webiny/app-headless-cms/features/contentEntry/bulkDeleteEntriesByIds/abstractions.js";
import { EntryActionCancelledError } from "@webiny/app-headless-cms/domain/contentEntry/errors.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms/types.js";
import type { CmsModel } from "@webiny/app-headless-cms/types.js";
import { ActiveReviewGuard } from "@webiny/workflows/admin/review/trash/ActiveReviewGuard/abstractions.js";
import { createTrashUseCaseFakes } from "@webiny/workflows/admin/review/testing/createTrashUseCaseFakes.js";
import { registerTrashUseCaseFakes } from "@webiny/workflows/admin/review/testing/registerTrashUseCaseFakes.js";
import { CmsModelContext } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { CmsWorkflows } from "~/admin/index.js";
import { CmsReviewTrashFeature } from "./feature.js";

// The composition root also mounts the other CMS workflow features; they are stubbed as in `src/index.test.tsx`.
vi.mock("~/admin/Components/CmsEntriesList/CmsReviewMoveEntryAction.js", () => {
    return { CmsReviewMoveEntryAction: () => null };
});

vi.mock("~/admin/Components/CmsEntriesList/CmsReviewScheduleEntryAction.js", () => {
    return { CmsReviewScheduleEntryAction: () => null };
});

vi.mock("~/admin/Components/CmsEntriesList/CmsReviewPublishEntryAction.js", () => {
    return { CmsReviewPublishEntryAction: () => null };
});

vi.mock("~/admin/Components/CmsEntriesList/CmsReviewBulkPublishAction.js", () => {
    return { CmsReviewBulkPublishAction: () => null };
});

vi.mock("~/admin/Components/ModelDelete/ModelDeleteWorkflowError.js", () => {
    return { ModelDeleteWorkflowError: () => null };
});

vi.mock("~/admin/Routes/index.js", () => {
    return { CmsWorkflowEditor: () => null };
});

vi.mock("~/admin/Components/ContentEntryForm/index.js", () => {
    return {
        CmsEntryReviewBar: () => null,
        CmsEntryReviewBlockedActions: () => null,
        ForcePublishNoticeDecorator: () => null,
        CmsEntryReviewFormLock: () => null,
        CmsEntryReviewNewRevision: () => null,
        CmsEntryReviewNewRevisionButton: () => null,
        CmsEntryReviewScheduleMenuItem: () => null
    };
});

vi.mock("~/admin/Components/ContentReviews/CmsContentReviews.js", () => {
    return { CmsContentReviews: () => <div data-testid="cms-content-reviews" /> };
});

vi.mock("~/admin/Components/ContentReviews/CmsContentReviewsSidebarItem.js", () => {
    return {
        CmsContentReviewsSidebarItem: () => <div data-testid="cms-content-reviews-sidebar" />
    };
});

vi.mock("~/admin/presentation/feature.js", () => {
    return {
        CmsWorkflowsFeature: { name: "Mock", register: () => undefined, resolve: () => undefined }
    };
});

vi.mock("~/admin/features/feature.js", () => {
    return {
        CmsWorkflowsCacheFeature: {
            name: "Mock",
            register: () => undefined,
            resolve: () => undefined
        }
    };
});

const MODEL = { modelId: "article", singularApiName: "Article", tags: [] } as unknown as CmsModel;

describe("CmsWorkflows (composition root)", () => {
    const createContainer = (isEnabled: boolean) => {
        const flagsService: FeatureFlagsService.Interface = {
            getFlags: () => new FeatureFlags({ advancedPublishingWorkflow: isEnabled }),
            isLoaded: () => true,
            loadFlags: async () => undefined
        };
        const guard = {
            runResult: vi.fn(
                async (
                    params: ActiveReviewGuard.ResultParams<void, BaseError<any>, BaseError<any>>
                ) => params.action()
            ),
            runBulk: vi.fn()
        };
        const decoratee = { execute: vi.fn(async () => Result.ok()) };
        const container = new Container();
        container.registerInstance(FeatureFlagsService, flagsService);
        container.registerInstance(MainGraphQLClient, { execute: vi.fn() });
        container.registerInstance(
            ActiveReviewGuard,
            guard as unknown as ActiveReviewGuard.Interface
        );
        container.registerInstance(DeleteEntryUseCase, decoratee);
        return { container, guard, decoratee };
    };

    it("wraps the delete use case with the review guard when the flag is on", async () => {
        const { container, guard, decoratee } = createContainer(true);

        render(
            <DiContainerProvider container={container}>
                <CmsWorkflows />
            </DiContainerProvider>
        );

        await container.resolve(DeleteEntryUseCase).execute({ model: MODEL, id: "entry-1" });

        expect(guard.runResult).toHaveBeenCalledTimes(1);
        expect(decoratee.execute).toHaveBeenCalledTimes(1);
    });

    it("leaves the delete use case unwrapped when the flag is off", async () => {
        const { container, guard, decoratee } = createContainer(false);

        render(
            <DiContainerProvider container={container}>
                <CmsWorkflows />
            </DiContainerProvider>
        );

        await container.resolve(DeleteEntryUseCase).execute({ model: MODEL, id: "entry-1" });

        expect(guard.runResult).not.toHaveBeenCalled();
        expect(decoratee.execute).toHaveBeenCalledTimes(1);
    });
});

describe("CmsReviewTrashFeature", () => {
    function setup() {
        const guard = {
            runResult: vi.fn(
                async (
                    params: ActiveReviewGuard.ResultParams<void, BaseError<any>, BaseError<any>>
                ) => params.action()
            ),
            runBulk: vi.fn(async <TItem,>(params: ActiveReviewGuard.BulkParams<TItem>) =>
                params.run(params.items, false)
            ),
            confirmBlocking: vi.fn()
        };
        const useCases = createTrashUseCaseFakes();
        const container = new Container();
        container.registerInstance(Notifications, {
            error: vi.fn()
        } as unknown as Notifications.Interface);
        container.registerInstance(CmsModelContext, { getModel: () => MODEL, setModel: vi.fn() });
        container.registerInstance(
            ActiveReviewGuard,
            guard as unknown as ActiveReviewGuard.Interface
        );
        registerTrashUseCaseFakes(container, useCases);
        container.registerInstance(DeleteEntryUseCase, { execute: vi.fn(async () => Result.ok()) });
        container.registerInstance(DeleteEntryRevisionUseCase, {
            execute: vi.fn(async () => Result.ok())
        });
        container.registerInstance(PermanentlyDeleteEntryUseCase, {
            execute: vi.fn(async () => Result.ok())
        });
        const bulkDecoratee = {
            vm: { processing: false, results: [] },
            execute: vi.fn(async (_items: CmsContentEntry[], _allSelected: boolean) => true)
        };
        container.registerInstance(BulkDeletePresenter, bulkDecoratee);
        container.registerInstance(BulkDeleteEntriesByIdsUseCase, {
            execute: vi.fn(async () =>
                Result.ok([{ id: "e2", result: Result.fail(new EntryActionCancelledError()) }])
            )
        });
        CmsReviewTrashFeature.register(container);
        return { container, guard, useCases, bulkDecoratee };
    }

    it("decorates the three delete use cases, the bulk delete use case and the bulk presenter", async () => {
        const { container, guard } = setup();

        await container.resolve(DeleteEntryUseCase).execute({ model: MODEL, id: "entry-1" });
        await container
            .resolve(DeleteEntryRevisionUseCase)
            .execute({ model: MODEL, revisionId: "entry-1#0002" });
        await container
            .resolve(PermanentlyDeleteEntryUseCase)
            .execute({ model: MODEL, id: "entry-1" });
        await container
            .resolve(BulkDeletePresenter)
            .execute([{ id: "e1#0001", entryId: "e1" } as CmsContentEntry], false);

        expect(guard.runResult).toHaveBeenCalledTimes(3);
        expect(guard.runResult.mock.calls.map(call => call[0].revisionId)).toEqual([
            null,
            "entry-1#0002",
            null
        ]);
        expect(guard.runResult.mock.calls.every(call => !("useCases" in call[0]))).toBe(true);
        expect(guard.runBulk).toHaveBeenCalledTimes(1);

        // The bulk delete hands each failed entry to the guard.
        await container
            .resolve(BulkDeleteEntriesByIdsUseCase)
            .execute({ model: MODEL, ids: ["e2"] });
        expect(guard.runResult).toHaveBeenCalledTimes(4);
        expect(guard.runResult.mock.calls[3][0].revisionId).toBeNull();
    });

    it("checks the loaded rows for reviews in progress before the bulk task, through the decorated presenter", async () => {
        const { container, guard, useCases, bulkDecoratee } = setup();
        const rows = [{ id: "e1#0001", entryId: "e1" } as CmsContentEntry];

        await container.resolve(BulkDeletePresenter).execute(rows, true);

        expect(useCases.listBlockingReviews.execute).toHaveBeenCalledWith({
            namespace: "cms.article",
            targetIds: ["e1"]
        });
        expect(guard.runBulk).not.toHaveBeenCalled();
        expect(bulkDecoratee.execute).toHaveBeenCalledWith(rows, true);
    });
});
