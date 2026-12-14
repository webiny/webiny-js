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
import { Page } from "@webiny/app-website-builder/domain/Page/Page.js";
import { Result } from "@webiny/feature/admin";
import { PageActionCancelledError } from "@webiny/app-website-builder/domain/Page/errors.js";
import type { BaseError } from "@webiny/feature/admin";
import { DeletePageUseCase } from "@webiny/app-website-builder/features/pages/deletePage/abstractions.js";
import { DeletePageRevisionUseCase } from "@webiny/app-website-builder/features/pages/deletePageRevision/abstractions.js";
import { BulkDeletePresenter } from "@webiny/app-website-builder/presentation/pages/bulkActions/abstractions.js";
import { BulkDeletePagesByIdsUseCase } from "@webiny/app-website-builder/features/pages/bulkDeletePagesByIds/abstractions.js";
import { ReviewNotificationService } from "@webiny/workflows/admin/review/notifications/abstractions.js";
import { ActiveReviewGuard } from "@webiny/workflows/admin/review/trash/ActiveReviewGuard/abstractions.js";
import { createTrashUseCaseFakes } from "@webiny/workflows/admin/review/testing/createTrashUseCaseFakes.js";
import { registerTrashUseCaseFakes } from "@webiny/workflows/admin/review/testing/registerTrashUseCaseFakes.js";
import { WebsiteBuilderWorkflows } from "~/admin/index.js";
import { WbReviewTrashFeature } from "./feature.js";

// The composition root also mounts the other WB workflow features; they are stubbed as in `src/index.test.tsx`.
vi.mock("~/admin/Routes/index.js", () => {
    return { WebsiteBuilderWorkflowsMenu: () => null };
});

vi.mock("~/admin/Components/index.js", () => {
    return {
        PageEditorConfig: () => null,
        PagesList: () => null
    };
});

vi.mock(
    "@webiny/workflows/admin/review/publishingOverrides/components/ForcePublishConfirmConfig.js",
    () => {
        return { ForcePublishConfirmConfig: () => null };
    }
);

vi.mock("~/admin/Components/ContentReviews/WbContentReviews.js", () => {
    return { WbContentReviews: () => null };
});

vi.mock("~/admin/presentation/page/PageList/feature.js", () => {
    return {
        PageListWorkflowsFeature: {
            name: "Mock",
            register: () => undefined,
            resolve: () => undefined
        }
    };
});

vi.mock("~/admin/presentation/page/PageGet/feature.js", () => {
    return {
        PageGetWorkflowsFeature: {
            name: "Mock",
            register: () => undefined,
            resolve: () => undefined
        }
    };
});

describe("WebsiteBuilderWorkflows (composition root)", () => {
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
            runBulk: vi.fn(async <TItem,>(params: ActiveReviewGuard.BulkParams<TItem>) =>
                params.run(params.items, false)
            )
        };
        const deletePage = { execute: vi.fn(async () => Result.ok()) };
        const deleteRevision = { execute: vi.fn(async () => Result.ok()) };
        const bulk = {
            vm: { processing: false, results: [] },
            execute: vi.fn(async () => undefined)
        };
        const container = new Container();
        container.registerInstance(FeatureFlagsService, flagsService);
        container.registerInstance(MainGraphQLClient, { execute: vi.fn() });
        container.registerInstance(ReviewNotificationService, { handle: vi.fn() });
        container.registerInstance(
            ActiveReviewGuard,
            guard as unknown as ActiveReviewGuard.Interface
        );
        container.registerInstance(DeletePageUseCase, deletePage);
        container.registerInstance(DeletePageRevisionUseCase, deleteRevision);
        container.registerInstance(BulkDeletePresenter, bulk);
        return { container, guard, deletePage, deleteRevision, bulk };
    };

    const exercise = async (container: Container) => {
        await container.resolve(DeletePageUseCase).execute({ id: "p1#0001", permanently: false });
        await container.resolve(DeletePageRevisionUseCase).execute({ id: "p1#0002" });
        await container
            .resolve(BulkDeletePresenter)
            .execute([Page.create({ id: "p1#0001", entryId: "p1" })]);
    };

    it("wraps the page delete, revision delete and bulk delete with the guard when the flag is on", async () => {
        const { container, guard, deletePage, deleteRevision } = createContainer(true);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );
        await exercise(container);

        expect(guard.runResult).toHaveBeenCalledTimes(2);
        expect(guard.runBulk).toHaveBeenCalledTimes(1);
        expect(deletePage.execute).toHaveBeenCalledTimes(1);
        expect(deleteRevision.execute).toHaveBeenCalledTimes(1);
    });

    it("leaves all three unwrapped when the flag is off", async () => {
        const { container, guard, deletePage, deleteRevision, bulk } = createContainer(false);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );
        await exercise(container);

        expect(guard.runResult).not.toHaveBeenCalled();
        expect(guard.runBulk).not.toHaveBeenCalled();
        expect(deletePage.execute).toHaveBeenCalledTimes(1);
        expect(deleteRevision.execute).toHaveBeenCalledTimes(1);
        expect(bulk.execute).toHaveBeenCalledTimes(1);
    });
});

describe("WbReviewTrashFeature", () => {
    function setup() {
        const guard = {
            runResult: vi.fn(
                async (
                    params: ActiveReviewGuard.ResultParams<void, BaseError<any>, BaseError<any>>
                ) => params.action()
            ),
            runBulk: vi.fn(async <TItem,>(params: ActiveReviewGuard.BulkParams<TItem>) =>
                params.run(params.items, false)
            )
        };
        const useCases = createTrashUseCaseFakes();
        const container = new Container();
        container.registerInstance(
            ActiveReviewGuard,
            guard as unknown as ActiveReviewGuard.Interface
        );
        registerTrashUseCaseFakes(container, useCases);
        container.registerInstance(DeletePageUseCase, { execute: vi.fn(async () => Result.ok()) });
        container.registerInstance(DeletePageRevisionUseCase, {
            execute: vi.fn(async () => Result.ok())
        });
        container.registerInstance(BulkDeletePresenter, {
            vm: { processing: false, results: [] },
            execute: vi.fn(async () => undefined)
        });
        container.registerInstance(BulkDeletePagesByIdsUseCase, {
            execute: vi.fn(async () =>
                Result.ok([{ id: "p2#0001", result: Result.fail(new PageActionCancelledError()) }])
            )
        });
        WbReviewTrashFeature.register(container);
        return { container, guard, useCases };
    }

    it("decorates the two delete use cases, the bulk delete use case and the bulk presenter", async () => {
        const { container, guard } = setup();

        await container
            .resolve(DeletePageUseCase)
            .execute({ id: "page-1#0001", permanently: false });
        await container.resolve(DeletePageRevisionUseCase).execute({ id: "page-1#0002" });
        await container
            .resolve(BulkDeletePresenter)
            .execute([Page.create({ id: "p1#0001", entryId: "p1" })]);

        expect(guard.runResult).toHaveBeenCalledTimes(2);
        expect(guard.runResult.mock.calls.map(call => call[0].revisionId)).toEqual([
            null,
            "page-1#0002"
        ]);
        expect(guard.runResult.mock.calls.every(call => !("useCases" in call[0]))).toBe(true);
        expect(guard.runBulk).toHaveBeenCalledTimes(1);

        // The bulk delete hands each failed page to the guard.
        await container
            .resolve(BulkDeletePagesByIdsUseCase)
            .execute({ ids: ["p2#0001"], permanently: false });
        expect(guard.runResult).toHaveBeenCalledTimes(3);
        expect(guard.runResult.mock.calls[2][0].revisionId).toBeNull();
    });
});
