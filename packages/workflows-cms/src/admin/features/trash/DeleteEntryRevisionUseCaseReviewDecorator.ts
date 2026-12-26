import { DeleteEntryRevisionUseCase } from "@webiny/app-headless-cms/features/contentEntry/deleteEntryRevision/abstractions.js";
import { ReviewableModel } from "~/admin/utils/ReviewableModel.js";
import { ActiveReviewGuard } from "@webiny/workflows/admin/review/trash/ActiveReviewGuard/abstractions.js";
import { EntryActionCancelledError } from "@webiny/app-headless-cms/domain/contentEntry/errors.js";

class DeleteEntryRevisionUseCaseReviewDecoratorImpl
    implements DeleteEntryRevisionUseCase.Interface
{
    constructor(
        private guard: ActiveReviewGuard.Interface,
        private decoratee: DeleteEntryRevisionUseCase.Interface
    ) {}

    async execute(params: DeleteEntryRevisionUseCase.Params): DeleteEntryRevisionUseCase.Return {
        if (!ReviewableModel.from(params.model).isReviewable()) {
            return this.decoratee.execute(params);
        }

        return this.guard.runResult({
            revisionId: params.revisionId,
            action: () => this.decoratee.execute(params),
            cancelled: () => new EntryActionCancelledError()
        });
    }
}

export const DeleteEntryRevisionUseCaseReviewDecorator = DeleteEntryRevisionUseCase.createDecorator(
    {
        decorator: DeleteEntryRevisionUseCaseReviewDecoratorImpl,
        dependencies: [ActiveReviewGuard]
    }
);
