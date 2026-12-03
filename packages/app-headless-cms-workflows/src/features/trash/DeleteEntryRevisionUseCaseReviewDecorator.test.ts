import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { DeleteEntryRevisionUseCase } from "@webiny/app-headless-cms/features/contentEntry/deleteEntryRevision/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms/types.js";
import { ReviewErrorCode } from "@webiny/app-workflows/review/domain/ReviewErrorCode.js";
import { ActiveReviewBlockCollector } from "@webiny/app-workflows/review/trash/ActiveReviewBlockCollector/ActiveReviewBlockCollector.js";
import { ActiveReviewGuard } from "@webiny/app-workflows/review/trash/ActiveReviewGuard/ActiveReviewGuard.js";
import { createTrashUseCaseFakes } from "@webiny/app-workflows/review/testing/createTrashUseCaseFakes.js";
import { registerTrashUseCaseFakes } from "@webiny/app-workflows/review/testing/registerTrashUseCaseFakes.js";
import { DeleteEntryRevisionUseCaseReviewDecorator } from "./DeleteEntryRevisionUseCaseReviewDecorator.js";

const MODEL = { modelId: "article", singularApiName: "Article", tags: [] } as unknown as CmsModel;
const SINGLETON_MODEL = {
    modelId: "settings",
    singularApiName: "Settings",
    tags: ["singleEntry"]
} as unknown as CmsModel;

function createRefusal() {
    return new GatewayError({
        message: "This content has a review in progress.",
        code: ReviewErrorCode.ActiveReviewOnTrash,
        data: {
            model: "cms.article",
            action: "delete",
            reviews: [
                {
                    reviewId: "review-2",
                    model: "cms.article",
                    targetId: "entry-1",
                    targetRevisionId: "entry-1#0002",
                    title: "Launch article",
                    stepPosition: 1,
                    stepCount: 2,
                    stepName: "Editor"
                }
            ]
        }
    });
}

function setup(decision: "confirm" | "dismiss" = "confirm") {
    const confirm = vi.fn(
        async (_name: string, _params: unknown, execute?: (data: unknown) => Promise<unknown>) => {
            if (decision === "dismiss") {
                return false;
            }
            return execute ? execute(undefined) : undefined;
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
    container.registerInstance(DeleteEntryRevisionUseCase, decoratee);
    container.registerDecorator(DeleteEntryRevisionUseCaseReviewDecorator);

    return {
        confirm,
        decoratee,
        useCases,
        useCase: container.resolve(DeleteEntryRevisionUseCase)
    };
}

describe("DeleteEntryRevisionUseCaseReviewDecorator", () => {
    it("passes through to the decoratee when the delete succeeds", async () => {
        const { confirm, decoratee, useCase } = setup();
        decoratee.execute.mockResolvedValue(Result.ok());

        const result = await useCase.execute({ model: MODEL, revisionId: "entry-1#0002" });

        expect(result.isOk()).toBe(true);
        expect(decoratee.execute).toHaveBeenCalledWith({
            model: MODEL,
            revisionId: "entry-1#0002"
        });
        expect(confirm).not.toHaveBeenCalled();
    });

    it("on the server refusal cancels only that revision's reviews, then repeats the delete", async () => {
        const { decoratee, useCases, useCase } = setup();
        decoratee.execute
            .mockResolvedValueOnce(Result.fail(createRefusal()))
            .mockResolvedValueOnce(Result.ok());

        const result = await useCase.execute({ model: MODEL, revisionId: "entry-1#0002" });

        expect(result.isOk()).toBe(true);
        expect(useCases.cancelReviewsForDelete.execute).toHaveBeenCalledTimes(1);
        expect(useCases.cancelReviewsForDelete.execute).toHaveBeenCalledWith({
            namespace: "cms.article",
            targetId: "entry-1",
            targetRevisionId: "entry-1#0002",
            action: "delete"
        });
        expect(decoratee.execute).toHaveBeenCalledTimes(2);
    });

    it("fails with Cms/Entry/ActionCancelled when the warning is dismissed", async () => {
        const { decoratee, useCases, useCase } = setup("dismiss");
        decoratee.execute.mockResolvedValue(Result.fail(createRefusal()));

        const result = await useCase.execute({ model: MODEL, revisionId: "entry-1#0002" });

        expect(result.isFail() && result.error.is("Cms/Entry/ActionCancelled")).toBe(true);
        expect(useCases.cancelReviewsForDelete.execute).not.toHaveBeenCalled();
    });

    it("returns any other failure unchanged", async () => {
        const { decoratee, useCase } = setup();
        const failure = new GatewayError({ message: "Network down" });
        decoratee.execute.mockResolvedValue(Result.fail(failure));

        const result = await useCase.execute({ model: MODEL, revisionId: "entry-1#0002" });

        expect(result.isFail() && result.error).toBe(failure);
    });

    it("calls the decoratee directly for a singleton model, without the guard", async () => {
        const { confirm, decoratee, useCases, useCase } = setup();
        decoratee.execute.mockResolvedValue(Result.fail(createRefusal()));

        const result = await useCase.execute({
            model: SINGLETON_MODEL,
            revisionId: "entry-1#0002"
        });

        expect(result.isFail() && result.error).toBeInstanceOf(GatewayError);
        expect(decoratee.execute).toHaveBeenCalledTimes(1);
        expect(useCases.cancelReviewsForDelete.execute).not.toHaveBeenCalled();
        expect(confirm).not.toHaveBeenCalled();
    });
});
