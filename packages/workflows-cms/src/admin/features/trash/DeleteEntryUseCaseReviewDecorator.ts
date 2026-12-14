import { DeleteEntryUseCase } from "@webiny/app-headless-cms/features/contentEntry/deleteEntry/abstractions.js";
import { ActiveReviewGuard } from "@webiny/workflows/admin/review/trash/ActiveReviewGuard/abstractions.js";
import { EntryActionCancelledError } from "@webiny/app-headless-cms/domain/contentEntry/errors.js";

class DeleteEntryUseCaseReviewDecoratorImpl implements DeleteEntryUseCase.Interface {
    constructor(
        private guard: ActiveReviewGuard.Interface,
        private decoratee: DeleteEntryUseCase.Interface
    ) {}

    async execute(params: DeleteEntryUseCase.Params): DeleteEntryUseCase.Return {
        return this.guard.runResult({
            revisionId: null,
            action: () => this.decoratee.execute(params),
            cancelled: () => new EntryActionCancelledError()
        });
    }
}

export const DeleteEntryUseCaseReviewDecorator = DeleteEntryUseCase.createDecorator({
    decorator: DeleteEntryUseCaseReviewDecoratorImpl,
    dependencies: [ActiveReviewGuard]
});
