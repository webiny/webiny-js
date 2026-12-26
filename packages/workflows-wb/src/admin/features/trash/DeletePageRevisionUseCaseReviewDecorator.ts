import { DeletePageRevisionUseCase } from "@webiny/app-website-builder/features/pages/deletePageRevision/abstractions.js";
import { PageActionCancelledError } from "@webiny/app-website-builder/domain/Page/errors.js";
import { ActiveReviewGuard } from "@webiny/workflows/admin/review/trash/ActiveReviewGuard/abstractions.js";

class DeletePageRevisionUseCaseReviewDecoratorImpl implements DeletePageRevisionUseCase.Interface {
    constructor(
        private guard: ActiveReviewGuard.Interface,
        private decoratee: DeletePageRevisionUseCase.Interface
    ) {}

    async execute(params: DeletePageRevisionUseCase.Params): DeletePageRevisionUseCase.Return {
        return this.guard.runResult({
            revisionId: params.id,
            action: () => this.decoratee.execute(params),
            cancelled: () => new PageActionCancelledError()
        });
    }
}

export const DeletePageRevisionUseCaseReviewDecorator = DeletePageRevisionUseCase.createDecorator({
    decorator: DeletePageRevisionUseCaseReviewDecoratorImpl,
    dependencies: [ActiveReviewGuard]
});
