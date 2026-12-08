import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import type { Page } from "@webiny/app-website-builder/domain/Page/Page.js";
import { DeletePageRepository } from "@webiny/app-website-builder/features/pages/deletePage/abstractions.js";
import { BulkDeletePagesByIdsUseCase as UseCaseAbstraction } from "@webiny/app-website-builder/features/pages/bulkDeletePagesByIds/abstractions.js";
import { BulkDeletePagesByIdsUseCase } from "@webiny/app-website-builder/features/pages/bulkDeletePagesByIds/BulkDeletePagesByIdsUseCase.js";
import type { ActiveReviewGuard as GuardAbstraction } from "@webiny/app-workflows/review/trash/ActiveReviewGuard/abstractions.js";
import { ActiveReviewBlockCollector } from "@webiny/app-workflows/review/trash/ActiveReviewBlockCollector/ActiveReviewBlockCollector.js";
import { ActiveReviewGuard } from "@webiny/app-workflows/review/trash/ActiveReviewGuard/ActiveReviewGuard.js";
import { createTrashUseCaseFakes } from "@webiny/app-workflows/review/testing/createTrashUseCaseFakes.js";
import { registerTrashUseCaseFakes } from "@webiny/app-workflows/review/testing/registerTrashUseCaseFakes.js";
import { BulkDeletePagesByIdsUseCaseReviewDecorator } from "./BulkDeletePagesByIdsUseCaseReviewDecorator.js";

function createRefusal(entryId: string) {
    return new DomainError({
        message: "This content has a review in progress.",
        code: "Workflows/Review/ActiveReviewOnTrash",
        data: {
            model: "wb.page",
            action: "trash",
            reviews: [
                {
                    reviewId: `review-${entryId}`,
                    model: "wb.page",
                    targetId: entryId,
                    targetRevisionId: `${entryId}#0001`,
                    title: `Title ${entryId}`,
                    stepPosition: 1,
                    stepCount: 2,
                    stepName: "Editor"
                }
            ]
        }
    });
}

const notAuthorized = new DomainError({
    code: "WebsiteBuilder/Page/NotAuthorized",
    message: "Not authorized!"
});

/*
 * The real bulk use case, decorator and guard, outside a page list bulk run. Only the repository,
 * the confirmation dialog and the review use cases are fakes. `p1` is under review, `p2` is
 * deleted, `p3` is not the user's to delete.
 */
function setup(decision: "confirm" | "dismiss") {
    const blocked = new Set(["p1"]);
    const repository = {
        execute: vi.fn(async (page: Page, _permanently: boolean) => {
            const entryId = page.id.split("#")[0];
            if (entryId === "p3") {
                return Result.fail(notAuthorized);
            }
            if (blocked.has(entryId)) {
                return Result.fail(createRefusal(entryId));
            }
            return Result.ok();
        })
    };
    const confirm = vi.fn(async (_name: string, params: GuardAbstraction.DialogParams) => {
        if (decision === "dismiss") {
            return false;
        }
        const result = await params.run();
        return result.isOk() ? undefined : false;
    });
    const useCases = createTrashUseCaseFakes();
    useCases.cancelReviewsForDelete.execute.mockImplementation(async params => {
        blocked.delete(params.targetId);
        return Result.ok([]);
    });

    const container = new Container();
    container.registerInstance(Confirmation, { confirm } as unknown as Confirmation.Interface);
    container.registerInstance(Notifications, {
        warning: vi.fn()
    } as unknown as Notifications.Interface);
    container.register(ActiveReviewBlockCollector).inSingletonScope();
    container.register(ActiveReviewGuard).inSingletonScope();
    registerTrashUseCaseFakes(container, useCases);
    container.registerInstance(DeletePageRepository, repository);
    container.register(BulkDeletePagesByIdsUseCase);
    container.registerDecorator(BulkDeletePagesByIdsUseCaseReviewDecorator);

    return { repository, confirm, useCase: container.resolve(UseCaseAbstraction) };
}

const ids = ["p1#0001", "p2#0001", "p3#0001"];

describe("BulkDeletePagesByIdsUseCaseReviewDecorator", () => {
    it("warns for the page under review and, on confirm, deletes it again", async () => {
        const { repository, confirm, useCase } = setup("confirm");

        const outcome = await useCase.execute({ ids, permanently: false });

        expect(confirm).toHaveBeenCalledTimes(1);
        expect(repository.execute.mock.calls.map(call => call[0].id)).toEqual([
            "p1#0001",
            "p2#0001",
            "p3#0001",
            "p1#0001"
        ]);
        // The repeat keeps the caller's params.
        expect(repository.execute.mock.calls[3][1]).toBe(false);

        const items = outcome.value;
        expect(items.map(item => item.id)).toEqual(ids);
        expect(items[0].result.isOk()).toBe(true);
        expect(items[1].result.isOk()).toBe(true);
        // Any other failure is returned as it is, without a warning.
        expect(items[2].result.error).toBe(notAuthorized);
    });

    it("fails the page with ActionCancelled when the warning is dismissed", async () => {
        const { repository, useCase } = setup("dismiss");

        const outcome = await useCase.execute({ ids, permanently: false });

        expect(repository.execute).toHaveBeenCalledTimes(3);
        const [first, second] = outcome.value;
        expect(first.result.error?.code).toBe("WebsiteBuilder/Page/ActionCancelled");
        expect(second.result.isOk()).toBe(true);
    });
});
