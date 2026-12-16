import { DeletePageUseCase } from "@webiny/app-website-builder/features/pages/deletePage/abstractions.js";
import { PageActionCancelledError } from "@webiny/app-website-builder/domain/Page/errors.js";
import { ActiveReviewGuard } from "@webiny/workflows/admin/review/trash/ActiveReviewGuard/abstractions.js";

class DeletePageUseCaseReviewDecoratorImpl implements DeletePageUseCase.Interface {
    constructor(
        private guard: ActiveReviewGuard.Interface,
        private decoratee: DeletePageUseCase.Interface
    ) {}

    async execute(params: DeletePageUseCase.Params): DeletePageUseCase.Return {
        return this.guard.runResult({
            revisionId: null,
            action: () => this.decoratee.execute(params),
            cancelled: () => new PageActionCancelledError()
        });
    }
}

export const DeletePageUseCaseReviewDecorator = DeletePageUseCase.createDecorator({
    decorator: DeletePageUseCaseReviewDecoratorImpl,
    dependencies: [ActiveReviewGuard]
});
