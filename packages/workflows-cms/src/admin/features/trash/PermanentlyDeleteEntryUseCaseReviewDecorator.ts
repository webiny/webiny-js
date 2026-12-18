import { PermanentlyDeleteEntryUseCase } from "@webiny/app-headless-cms/features/contentEntry/permanentlyDeleteEntry/abstractions.js";
import { ActiveReviewGuard } from "@webiny/workflows/admin/review/trash/ActiveReviewGuard/abstractions.js";
import { EntryActionCancelledError } from "@webiny/app-headless-cms/domain/contentEntry/errors.js";

class PermanentlyDeleteEntryUseCaseReviewDecoratorImpl
    implements PermanentlyDeleteEntryUseCase.Interface
{
    constructor(
        private guard: ActiveReviewGuard.Interface,
        private decoratee: PermanentlyDeleteEntryUseCase.Interface
    ) {}

    async execute(
        params: PermanentlyDeleteEntryUseCase.Params
    ): PermanentlyDeleteEntryUseCase.Return {
        return this.guard.runResult({
            revisionId: null,
            action: () => this.decoratee.execute(params),
            cancelled: () => new EntryActionCancelledError()
        });
    }
}

export const PermanentlyDeleteEntryUseCaseReviewDecorator =
    PermanentlyDeleteEntryUseCase.createDecorator({
        decorator: PermanentlyDeleteEntryUseCaseReviewDecoratorImpl,
        dependencies: [ActiveReviewGuard]
    });
