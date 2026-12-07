import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import type { CmsContentEntry } from "~/types.js";
import { BulkMoveEntriesByIdsUseCase } from "~/features/contentEntry/bulkMoveEntriesByIds/abstractions.js";
import { BulkMoveEntriesByQueryUseCase } from "~/features/contentEntry/bulkMoveEntriesByQuery/abstractions.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { BulkMovePresenter as Abstraction } from "./abstractions.js";
import { BulkActionResult } from "@webiny/app-admin/components/BulkActions/BulkActionResult.js";

class BulkMovePresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(
        private bulkMoveByIds: BulkMoveEntriesByIdsUseCase.Interface,
        private bulkMoveByQuery: BulkMoveEntriesByQueryUseCase.Interface,
        private modelAccessor: CmsModelContext.Interface
    ) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: CmsContentEntry[], allSelected: boolean, folderId: string): Promise<void> {
        const model = this.modelAccessor.getModel();

        await this.state.run(async () => {
            if (allSelected) {
                // A background task moves them: there is nothing to report per entry.
                const result = await this.bulkMoveByQuery.execute({
                    model,
                    where: { id_in: items.map(i => i.id) },
                    folderId
                });
                if (result.isFail()) {
                    throw result.error;
                }
                return [];
            }

            const outcome = await this.bulkMoveByIds.execute({
                model,
                ids: items.map(i => i.id),
                folderId
            });
            return BulkActionResult.fromOutcome(
                items.map(entry => ({ id: entry.id, title: entry.meta.title })),
                outcome,
                {
                    success: "Entry successfully moved."
                }
            );
        });
    }
}

export const BulkMovePresenter = Abstraction.createImplementation({
    implementation: BulkMovePresenterImpl,
    dependencies: [BulkMoveEntriesByIdsUseCase, BulkMoveEntriesByQueryUseCase, CmsModelContext]
});
