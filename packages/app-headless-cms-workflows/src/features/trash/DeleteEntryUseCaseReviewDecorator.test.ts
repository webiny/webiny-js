import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { DeleteEntryUseCase } from "@webiny/app-headless-cms/features/contentEntry/deleteEntry/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms/types.js";
import { ReviewErrorCode } from "@webiny/app-workflows/review/domain/ReviewErrorCode.js";
import { ActiveReviewBlockCollector } from "@webiny/app-workflows/review/trash/ActiveReviewBlockCollector/ActiveReviewBlockCollector.js";
import { ActiveReviewGuard } from "@webiny/app-workflows/review/trash/ActiveReviewGuard/ActiveReviewGuard.js";
import { createTrashUseCaseFakes } from "@webiny/app-workflows/review/testing/createTrashUseCaseFakes.js";
import { registerTrashUseCaseFakes } from "@webiny/app-workflows/review/testing/registerTrashUseCaseFakes.js";
import { DeleteEntryUseCaseReviewDecorator } from "./DeleteEntryUseCaseReviewDecorator.js";

const MODEL = { modelId: "article", singularApiName: "Article" } as CmsModel;

function createRefusal(action: "trash" | "delete" = "trash") {
    return new GatewayError({
        message: "This content has a review in progress.",
        code: ReviewErrorCode.ActiveReviewOnTrash,
        data: {
            model: "cms.article",
            action,
            reviews: [
                {
                    reviewId: "review-1",
                    model: "cms.article",
                    targetId: "entry-1",
                    targetRevisionId: "entry-1#0001",
                    title: "Launch article",
                    stepPosition: 2,
                    stepCount: 3,
                    stepName: "Legal"
                }
            ]
        }
    });
}

/*
 * Like `ConfirmationImpl`, a failed `execute` keeps the warning open with its error; the warning
 * is then dismissed (`false`).
 */
function setup(decision: "confirm" | "dismiss" = "confirm") {
    const dialogErrors: unknown[] = [];
    const confirm = vi.fn(
        async (_name: string, _params: unknown, execute?: (data: unknown) => Promise<unknown>) => {
            if (decision === "dismiss") {
                return false;
            }
            try {
                return execute ? await execute(undefined) : undefined;
            } catch (error) {
                dialogErrors.push(error);
                return false;
            }
        }
    );
    const decoratee = { execute: vi.fn() };
    const useCases = createTrashUseCaseFakes();

    const container = new Container();
    container.registerInstance(Confirmation, { confirm } as unknown as Confirmation.Interface);
    container.registerInstance(Notifications, {
        notify: vi.fn(),
        success: vi.fn(),
        warning: vi.fn()
    } as unknown as Notifications.Interface);
    container.register(ActiveReviewBlockCollector).inSingletonScope();
    container.register(ActiveReviewGuard).inSingletonScope();
    registerTrashUseCaseFakes(container, useCases);
    container.registerInstance(DeleteEntryUseCase, decoratee);
    container.registerDecorator(DeleteEntryUseCaseReviewDecorator);

    return {
        confirm,
        dialogErrors,
        decoratee,
        useCases,
        useCase: container.resolve(DeleteEntryUseCase)
    };
}

describe("DeleteEntryUseCaseReviewDecorator", () => {
    it("passes through to the decoratee when the trash succeeds", async () => {
        const { confirm, decoratee, useCases, useCase } = setup();
        decoratee.execute.mockResolvedValue(Result.ok());

        const result = await useCase.execute({ model: MODEL, id: "entry-1" });

        expect(result.isOk()).toBe(true);
        expect(decoratee.execute).toHaveBeenCalledTimes(1);
        expect(decoratee.execute).toHaveBeenCalledWith({ model: MODEL, id: "entry-1" });
        expect(confirm).not.toHaveBeenCalled();
        expect(useCases.cancelReviewsForDelete.execute).not.toHaveBeenCalled();
    });

    it("on the server refusal warns, cancels the whole entry once and repeats the trash", async () => {
        const { confirm, decoratee, useCases, useCase } = setup();
        decoratee.execute
            .mockResolvedValueOnce(Result.fail(createRefusal("trash")))
            .mockResolvedValueOnce(Result.ok());

        const result = await useCase.execute({ model: MODEL, id: "entry-1" });

        expect(result.isOk()).toBe(true);
        expect(confirm).toHaveBeenCalledTimes(1);
        expect(useCases.cancelReviewsForDelete.execute).toHaveBeenCalledTimes(1);
        expect(useCases.cancelReviewsForDelete.execute).toHaveBeenCalledWith({
            namespace: "cms.article",
            targetId: "entry-1",
            targetRevisionId: null,
            action: "trash"
        });
        expect(decoratee.execute).toHaveBeenCalledTimes(2);
    });

    it("fails with Cms/Entry/ActionCancelled when the warning is dismissed, with nothing cancelled or repeated", async () => {
        const { decoratee, useCases, useCase } = setup("dismiss");
        decoratee.execute.mockResolvedValue(Result.fail(createRefusal()));

        const result = await useCase.execute({ model: MODEL, id: "entry-1" });

        expect(result.isFail() && result.error.is("Cms/Entry/ActionCancelled")).toBe(true);
        expect(useCases.cancelReviewsForDelete.execute).not.toHaveBeenCalled();
        expect(decoratee.execute).toHaveBeenCalledTimes(1);
    });

    it("returns any other failure unchanged", async () => {
        const { confirm, decoratee, useCase } = setup();
        const failure = new GatewayError({ message: "Network down" });
        decoratee.execute.mockResolvedValue(Result.fail(failure));

        const result = await useCase.execute({ model: MODEL, id: "entry-1" });

        expect(result.isFail() && result.error).toBe(failure);
        expect(confirm).not.toHaveBeenCalled();
    });

    it("shows a second refusal in the open warning, and fails as cancelled once it is dismissed", async () => {
        const { confirm, dialogErrors, decoratee, useCase } = setup();
        const second = createRefusal();
        decoratee.execute
            .mockResolvedValueOnce(Result.fail(createRefusal()))
            .mockResolvedValueOnce(Result.fail(second));

        const result = await useCase.execute({ model: MODEL, id: "entry-1" });

        expect(dialogErrors).toEqual([second]);
        expect(result.isFail() && result.error.is("Cms/Entry/ActionCancelled")).toBe(true);
        expect(confirm).toHaveBeenCalledTimes(1);
    });
});
