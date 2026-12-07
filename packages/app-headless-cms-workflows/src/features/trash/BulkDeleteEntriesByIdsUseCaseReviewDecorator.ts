import { Result } from "@webiny/feature/admin";
import { BulkDeleteEntriesByIdsUseCase } from "@webiny/app-headless-cms/features/contentEntry/bulkDeleteEntriesByIds/abstractions.js";
import type { DeleteEntryUseCase } from "@webiny/app-headless-cms/features/contentEntry/deleteEntry/abstractions.js";
import { EntryActionCancelledError } from "@webiny/app-headless-cms/domain/contentEntry/errors.js";
import { ActiveReviewGuard } from "@webiny/app-workflows/review/trash/ActiveReviewGuard/abstractions.js";

type Item = BulkDeleteEntriesByIdsUseCase.Item;

/*
 * The bulk delete doesn't go through `DeleteEntryUseCase`, so its review decorator doesn't see the
 * entries a review refused. This decorator hands each refused entry's result to the guard, as the
 * single-entry decorator does:
 *  - inside the entries list's bulk run (`BulkDeletePresenterReviewDecorator` → `runBulk`), the
 *    guard records the refusal for its one warning and the entry fails with
 *    `EntryActionCancelledError`;
 *  - anywhere else, the guard warns for that entry and, on confirm, deletes it again.
 * Entries that were deleted, or failed for any other reason, are returned unchanged.
 */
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
        // One at a time, so that outside a bulk run the warnings never stack up.
        for (const item of outcome.value.items) {
            items.push(item.result.isOk() ? item : await this.guardItem(item, params));
        }

        return Result.ok({ items });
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
        return outcome.value.items[0].result;
    }
}

export const BulkDeleteEntriesByIdsUseCaseReviewDecorator =
    BulkDeleteEntriesByIdsUseCase.createDecorator({
        decorator: BulkDeleteEntriesByIdsUseCaseReviewDecoratorImpl,
        dependencies: [ActiveReviewGuard]
    });
