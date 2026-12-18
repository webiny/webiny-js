import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import type { CmsContentEntry } from "~/types.js";
import { BulkUnpublishEntriesByIdsUseCase } from "~/features/contentEntry/bulkUnpublishEntriesByIds/abstractions.js";
import { BulkUnpublishEntriesByQueryUseCase } from "~/features/contentEntry/bulkUnpublishEntriesByQuery/abstractions.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { BulkUnpublishPresenter as Abstraction } from "./abstractions.js";
import { BulkActionResult } from "@webiny/app-admin/components/BulkActions/BulkActionResult.js";

class BulkUnpublishPresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(
        private bulkUnpublishByIds: BulkUnpublishEntriesByIdsUseCase.Interface,
        private bulkUnpublishByQuery: BulkUnpublishEntriesByQueryUseCase.Interface,
        private modelAccessor: CmsModelContext.Interface
    ) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: CmsContentEntry[], allSelected: boolean): Promise<void> {
        const model = this.modelAccessor.getModel();

        await this.state.run(async () => {
            if (allSelected) {
                // A background task unpublishes them: there is nothing to report per entry.
                const result = await this.bulkUnpublishByQuery.execute({
                    model,
                    where: { id_in: items.map(i => i.id) }
                });
                if (result.isFail()) {
                    throw result.error;
                }
                return [];
            }

            const outcome = await this.bulkUnpublishByIds.execute({
                model,
                ids: items.map(i => i.id)
            });
            return BulkActionResult.fromOutcome(
                items.map(entry => ({ id: entry.id, title: entry.meta.title })),
                outcome,
                {
                    success: "Entry successfully unpublished."
                }
            );
        });
    }
}

export const BulkUnpublishPresenter = Abstraction.createImplementation({
    implementation: BulkUnpublishPresenterImpl,
    dependencies: [
        BulkUnpublishEntriesByIdsUseCase,
        BulkUnpublishEntriesByQueryUseCase,
        CmsModelContext
    ]
});
