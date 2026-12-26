import { Result } from "@webiny/feature/admin";
import { BulkDeleteEntriesByIdsUseCase } from "@webiny/app-headless-cms/features/contentEntry/bulkDeleteEntriesByIds/abstractions.js";
import type { DeleteEntryUseCase } from "@webiny/app-headless-cms/features/contentEntry/deleteEntry/abstractions.js";
import { EntryActionCancelledError } from "@webiny/app-headless-cms/domain/contentEntry/errors.js";
import { ActiveReviewGuard } from "@webiny/workflows/admin/review/trash/ActiveReviewGuard/abstractions.js";

type Item = BulkDeleteEntriesByIdsUseCase.Item;

class BulkDeleteEntriesByIdsUseCaseReviewDecoratorImpl
    implements BulkDeleteEntriesByIdsUseCase.Interface
{
    constructor(
        private guard: ActiveReviewGuard.Interface,
        private decoratee: BulkDeleteEntriesByIdsUseCase.Interface
    ) {}

    async execute(
        params: BulkDeleteEntriesByIdsUseCase.Params
    ): BulkDeleteEntriesByIdsUseCase.Return {
        const outcome = await this.decoratee.execute(params);
        if (outcome.isFail()) {
            return outcome;
        }

        const items: Item[] = [];
        for (const item of outcome.value) {
            items.push(item.result.isOk() ? item : await this.guardItem(item, params));
        }

        return Result.ok(items);
    }

    private async guardItem(
        item: Item,
        params: BulkDeleteEntriesByIdsUseCase.Params
    ): Promise<Item> {
        let first = true;
        const result = await this.guard.runResult({
            revisionId: null,
            action: async () => {
                if (first) {
                    first = false;
                    return item.result;
                }
                return this.deleteAgain(item.id, params);
            },
            cancelled: () => new EntryActionCancelledError()
        });

        return { id: item.id, result };
    }

    private async deleteAgain(
        id: string,
        params: BulkDeleteEntriesByIdsUseCase.Params
    ): Promise<Result<void, DeleteEntryUseCase.Error>> {
        const outcome = await this.decoratee.execute({ ...params, ids: [id] });
        if (outcome.isFail()) {
            return Result.fail(outcome.error);
        }
        return outcome.value[0].result;
    }
}

export const BulkDeleteEntriesByIdsUseCaseReviewDecorator =
    BulkDeleteEntriesByIdsUseCase.createDecorator({
        decorator: BulkDeleteEntriesByIdsUseCaseReviewDecoratorImpl,
        dependencies: [ActiveReviewGuard]
    });
