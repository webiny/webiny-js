import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms/types.js";
import { DeleteEntryRepository } from "@webiny/app-headless-cms/features/contentEntry/deleteEntry/abstractions.js";
import { BulkDeleteEntriesByIdsUseCase as UseCaseAbstraction } from "@webiny/app-headless-cms/features/contentEntry/bulkDeleteEntriesByIds/abstractions.js";
import { BulkDeleteEntriesByIdsUseCase } from "@webiny/app-headless-cms/features/contentEntry/bulkDeleteEntriesByIds/BulkDeleteEntriesByIdsUseCase.js";
import type { ActiveReviewGuard as GuardAbstraction } from "@webiny/app-workflows/review/trash/ActiveReviewGuard/abstractions.js";
import { ActiveReviewBlockCollector } from "@webiny/app-workflows/review/trash/ActiveReviewBlockCollector/ActiveReviewBlockCollector.js";
import { ActiveReviewGuard } from "@webiny/app-workflows/review/trash/ActiveReviewGuard/ActiveReviewGuard.js";
import { createTrashUseCaseFakes } from "@webiny/app-workflows/review/testing/createTrashUseCaseFakes.js";
import { registerTrashUseCaseFakes } from "@webiny/app-workflows/review/testing/registerTrashUseCaseFakes.js";
import { BulkDeleteEntriesByIdsUseCaseReviewDecorator } from "./BulkDeleteEntriesByIdsUseCaseReviewDecorator.js";

const MODEL = { modelId: "article", singularApiName: "Article" } as CmsModel;

function createRefusal(entryId: string) {
    return new DomainError({
        message: "This content has a review in progress.",
        code: "Workflows/Review/ActiveReviewOnTrash",
        data: {
            model: "cms.article",
            action: "trash",
            reviews: [
                {
                    reviewId: `review-${entryId}`,
                    model: "cms.article",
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
    code: "Cms/Entry/NotAuthorized",
    message: "Not authorized!"
});

/*
 * The real bulk use case, decorator and guard, outside an entries list bulk run. Only the
 * repository, the confirmation dialog and the review use cases are fakes. `e1` is under review,
 * `e2` is moved to the trash, `e3` is not the user's to delete.
 */
function setup(decision: "confirm" | "dismiss") {
    const blocked = new Set(["e1"]);
    const repository = {
        execute: vi.fn(async (params: { model: CmsModel; id: string }) => {
            if (params.id === "e3") {
                return Result.fail(notAuthorized);
            }
            if (blocked.has(params.id)) {
                return Result.fail(createRefusal(params.id));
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
    container.registerInstance(DeleteEntryRepository, repository);
    container.register(BulkDeleteEntriesByIdsUseCase);
    container.registerDecorator(BulkDeleteEntriesByIdsUseCaseReviewDecorator);

    return { repository, confirm, useCase: container.resolve(UseCaseAbstraction) };
}

const ids = ["e1", "e2", "e3"];

describe("BulkDeleteEntriesByIdsUseCaseReviewDecorator", () => {
    it("warns for the entry under review and, on confirm, moves it to the trash again", async () => {
        const { repository, confirm, useCase } = setup("confirm");

        const outcome = await useCase.execute({ model: MODEL, ids });

        expect(confirm).toHaveBeenCalledTimes(1);
        expect(repository.execute.mock.calls.map(call => call[0].id)).toEqual([
            "e1",
            "e2",
            "e3",
            "e1"
        ]);
        // The repeat keeps the caller's model.
        expect(repository.execute.mock.calls[3][0].model).toBe(MODEL);

        const items = outcome.value;
        expect(items.map(item => item.id)).toEqual(ids);
        expect(items[0].result.isOk()).toBe(true);
        expect(items[1].result.isOk()).toBe(true);
        // Any other failure is returned as it is, without a warning.
        expect(items[2].result.error).toBe(notAuthorized);
    });

    it("fails the entry with ActionCancelled when the warning is dismissed", async () => {
        const { repository, useCase } = setup("dismiss");

        const outcome = await useCase.execute({ model: MODEL, ids });

        expect(repository.execute).toHaveBeenCalledTimes(3);
        const [first, second] = outcome.value;
        expect(first.result.error?.code).toBe("Cms/Entry/ActionCancelled");
        expect(second.result.isOk()).toBe(true);
    });
});
