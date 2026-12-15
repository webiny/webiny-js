import { Result } from "@webiny/feature/admin";
import { BulkDeletePagesByIdsUseCase } from "@webiny/app-website-builder/features/pages/bulkDeletePagesByIds/abstractions.js";
import type { DeletePageUseCase } from "@webiny/app-website-builder/features/pages/deletePage/abstractions.js";
import { PageActionCancelledError } from "@webiny/app-website-builder/domain/Page/errors.js";
import { ActiveReviewGuard } from "@webiny/workflows/admin/review/trash/ActiveReviewGuard/abstractions.js";

type Item = BulkDeletePagesByIdsUseCase.Item;

class BulkDeletePagesByIdsUseCaseReviewDecoratorImpl
    implements BulkDeletePagesByIdsUseCase.Interface
{
    constructor(
        private guard: ActiveReviewGuard.Interface,
        private decoratee: BulkDeletePagesByIdsUseCase.Interface
    ) {}

    async execute(params: BulkDeletePagesByIdsUseCase.Params): BulkDeletePagesByIdsUseCase.Return {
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

    private async guardItem(item: Item, params: BulkDeletePagesByIdsUseCase.Params): Promise<Item> {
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
            cancelled: () => new PageActionCancelledError()
        });

        return { id: item.id, result };
    }

    private async deleteAgain(
        id: string,
        params: BulkDeletePagesByIdsUseCase.Params
    ): Promise<Result<void, DeletePageUseCase.Error>> {
        const outcome = await this.decoratee.execute({ ...params, ids: [id] });
        if (outcome.isFail()) {
            return Result.fail(outcome.error);
        }
        return outcome.value[0].result;
    }
}

export const BulkDeletePagesByIdsUseCaseReviewDecorator =
    BulkDeletePagesByIdsUseCase.createDecorator({
        decorator: BulkDeletePagesByIdsUseCaseReviewDecoratorImpl,
        dependencies: [ActiveReviewGuard]
    });
