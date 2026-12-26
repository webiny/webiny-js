// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import type { ActiveReviewGuard as GuardAbstraction } from "@webiny/workflows/admin/review/trash/ActiveReviewGuard/abstractions.js";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { PermanentlyDeleteEntryUseCase } from "@webiny/app-headless-cms/features/contentEntry/permanentlyDeleteEntry/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms/types.js";
import { ActiveReviewBlockCollector } from "@webiny/workflows/admin/review/trash/ActiveReviewBlockCollector/ActiveReviewBlockCollector.js";
import { ActiveReviewGuard } from "@webiny/workflows/admin/review/trash/ActiveReviewGuard/ActiveReviewGuard.js";
import { createTrashUseCaseFakes } from "@webiny/workflows/admin/review/testing/createTrashUseCaseFakes.js";
import { registerTrashUseCaseFakes } from "@webiny/workflows/admin/review/testing/registerTrashUseCaseFakes.js";
import { PermanentlyDeleteEntryUseCaseReviewDecorator } from "./PermanentlyDeleteEntryUseCaseReviewDecorator.js";

const MODEL = { modelId: "article", singularApiName: "Article" } as CmsModel;

function createRefusal() {
    return new DomainError({
        message: "This content has a review in progress.",
        code: "Workflows/Review/ActiveReviewOnTrash",
        data: {
            model: "cms.article",
            action: "delete",
            reviews: [
                {
                    reviewId: "review-1",
                    model: "cms.article",
                    targetId: "entry-1",
                    targetRevisionId: "entry-1#0001",
                    title: "Launch article",
                    stepPosition: 1,
                    stepCount: 1,
                    stepName: "Editor"
                }
            ]
        }
    });
}

function setup(decision: "confirm" | "dismiss" = "confirm") {
    const confirm = vi.fn(async (_name: string, params: GuardAbstraction.DialogParams) => {
        if (decision === "dismiss") {
            return false;
        }
        const result = await params.run();
        return result.isOk() ? undefined : false;
    });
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
    container.registerInstance(PermanentlyDeleteEntryUseCase, decoratee);
    container.registerDecorator(PermanentlyDeleteEntryUseCaseReviewDecorator);

    return {
        confirm,
        decoratee,
        useCases,
        useCase: container.resolve(PermanentlyDeleteEntryUseCase)
    };
}

describe("PermanentlyDeleteEntryUseCaseReviewDecorator", () => {
    it("passes through to the decoratee when the delete succeeds", async () => {
        const { confirm, decoratee, useCase } = setup();
        decoratee.execute.mockResolvedValue(Result.ok());

        const result = await useCase.execute({ model: MODEL, id: "entry-1" });

        expect(result.isOk()).toBe(true);
        expect(decoratee.execute).toHaveBeenCalledWith({ model: MODEL, id: "entry-1" });
        expect(confirm).not.toHaveBeenCalled();
    });

    it("on the server refusal cancels the whole entry (no revision id), then repeats the delete", async () => {
        const { decoratee, useCases, useCase } = setup();
        decoratee.execute
            .mockResolvedValueOnce(Result.fail(createRefusal()))
            .mockResolvedValueOnce(Result.ok());

        const result = await useCase.execute({ model: MODEL, id: "entry-1" });

        expect(result.isOk()).toBe(true);
        expect(useCases.cancelReviewsForDelete.execute).toHaveBeenCalledWith({
            namespace: "cms.article",
            targetId: "entry-1",
            targetRevisionId: null,
            action: "delete"
        });
        expect(decoratee.execute).toHaveBeenCalledTimes(2);
    });

    it("fails with Cms/Entry/ActionCancelled when the warning is dismissed", async () => {
        const { decoratee, useCases, useCase } = setup("dismiss");
        decoratee.execute.mockResolvedValue(Result.fail(createRefusal()));

        const result = await useCase.execute({ model: MODEL, id: "entry-1" });

        expect(result.isFail() && result.error.is("Cms/Entry/ActionCancelled")).toBe(true);
        expect(useCases.cancelReviewsForDelete.execute).not.toHaveBeenCalled();
    });

    it("returns any other failure unchanged", async () => {
        const { decoratee, useCase } = setup();
        const failure = new DomainError({ message: "Network down" });
        decoratee.execute.mockResolvedValue(Result.fail(failure));

        const result = await useCase.execute({ model: MODEL, id: "entry-1" });

        expect(result.isFail() && result.error).toBe(failure);
    });
});
