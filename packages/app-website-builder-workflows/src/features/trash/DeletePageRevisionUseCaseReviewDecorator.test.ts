import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { DeletePageRevisionUseCase } from "@webiny/app-website-builder/features/pages/deletePageRevision/abstractions.js";
import { ReviewErrorCode } from "@webiny/app-workflows/review/domain/ReviewErrorCode.js";
import { ActiveReviewBlockCollector } from "@webiny/app-workflows/review/trash/ActiveReviewBlockCollector/ActiveReviewBlockCollector.js";
import { ActiveReviewGuard } from "@webiny/app-workflows/review/trash/ActiveReviewGuard/ActiveReviewGuard.js";
import { createTrashUseCaseFakes } from "@webiny/app-workflows/review/testing/createTrashUseCaseFakes.js";
import { registerTrashUseCaseFakes } from "@webiny/app-workflows/review/testing/registerTrashUseCaseFakes.js";
import { DeletePageRevisionUseCaseReviewDecorator } from "./DeletePageRevisionUseCaseReviewDecorator.js";

function createRefusal() {
    return new GatewayError({
        message: "This content has a review in progress.",
        code: ReviewErrorCode.ActiveReviewOnTrash,
        data: {
            model: "wb.page",
            action: "delete",
            reviews: [
                {
                    reviewId: "review-2",
                    model: "wb.page",
                    targetId: "page-1",
                    targetRevisionId: "page-1#0002",
                    title: "Home page",
                    stepPosition: 2,
                    stepCount: 2,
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
    container.registerInstance(DeletePageRevisionUseCase, decoratee);
    container.registerDecorator(DeletePageRevisionUseCaseReviewDecorator);

    return {
        confirm,
        dialogErrors,
        decoratee,
        useCases,
        useCase: container.resolve(DeletePageRevisionUseCase)
    };
}

describe("DeletePageRevisionUseCaseReviewDecorator", () => {
    it("passes through to the decoratee when the delete succeeds", async () => {
        const { confirm, decoratee, useCase } = setup();
        decoratee.execute.mockResolvedValue(Result.ok());

        const result = await useCase.execute({ id: "page-1#0002" });

        expect(result.isOk()).toBe(true);
        expect(decoratee.execute).toHaveBeenCalledWith({ id: "page-1#0002" });
        expect(confirm).not.toHaveBeenCalled();
    });

    it("on the server refusal cancels only that revision's reviews, then repeats the delete (R235)", async () => {
        const { decoratee, useCases, useCase } = setup();
        decoratee.execute
            .mockResolvedValueOnce(Result.fail(createRefusal()))
            .mockResolvedValueOnce(Result.ok());

        const result = await useCase.execute({ id: "page-1#0002" });

        expect(result.isOk()).toBe(true);
        expect(useCases.cancelReviewsForDelete.execute).toHaveBeenCalledTimes(1);
        expect(useCases.cancelReviewsForDelete.execute).toHaveBeenCalledWith({
            namespace: "wb.page",
            targetId: "page-1",
            targetRevisionId: "page-1#0002",
            action: "delete"
        });
        expect(decoratee.execute).toHaveBeenCalledTimes(2);
    });

    it("fails with WebsiteBuilder/Page/ActionCancelled when the warning is dismissed", async () => {
        const { decoratee, useCases, useCase } = setup("dismiss");
        decoratee.execute.mockResolvedValue(Result.fail(createRefusal()));

        const result = await useCase.execute({ id: "page-1#0002" });

        expect(result.isFail() && result.error.is("WebsiteBuilder/Page/ActionCancelled")).toBe(
            true
        );
        expect(useCases.cancelReviewsForDelete.execute).not.toHaveBeenCalled();
    });

    it("returns any other failure unchanged", async () => {
        const { decoratee, useCase } = setup();
        const failure = new GatewayError({ message: "Network down" });
        decoratee.execute.mockResolvedValue(Result.fail(failure));

        const result = await useCase.execute({ id: "page-1#0002" });

        expect(result.isFail() && result.error).toBe(failure);
    });
});
