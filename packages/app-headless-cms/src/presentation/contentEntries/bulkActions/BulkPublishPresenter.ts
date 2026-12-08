import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import type { CmsContentEntry } from "~/types.js";
import { BulkPublishEntriesByIdsUseCase } from "~/features/contentEntry/bulkPublishEntriesByIds/abstractions.js";
import { BulkPublishEntriesByQueryUseCase } from "~/features/contentEntry/bulkPublishEntriesByQuery/abstractions.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { BulkPublishPresenter as Abstraction } from "./abstractions.js";
import { BulkActionResult } from "@webiny/app-admin/components/BulkActions/BulkActionResult.js";

class BulkPublishPresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(
        private bulkPublishByIds: BulkPublishEntriesByIdsUseCase.Interface,
        private bulkPublishByQuery: BulkPublishEntriesByQueryUseCase.Interface,
        private modelAccessor: CmsModelContext.Interface
    ) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: CmsContentEntry[], allSelected: boolean): Promise<void> {
        const model = this.modelAccessor.getModel();

        await this.state.run(async () => {
            if (allSelected) {
                // A background task publishes them: there is nothing to report per entry.
                const result = await this.bulkPublishByQuery.execute({
                    model,
                    where: { id_in: items.map(i => i.id) }
                });
                if (result.isFail()) {
                    throw result.error;
                }
                return [];
            }

            const outcome = await this.bulkPublishByIds.execute({
                model,
                ids: items.map(i => i.id)
            });
            return BulkActionResult.fromOutcome(
                items.map(entry => ({ id: entry.id, title: entry.meta.title })),
                outcome,
                {
                    success: "Entry successfully published."
                }
            );
        });
    }
}

export const BulkPublishPresenter = Abstraction.createImplementation({
    implementation: BulkPublishPresenterImpl,
    dependencies: [
        BulkPublishEntriesByIdsUseCase,
        BulkPublishEntriesByQueryUseCase,
        CmsModelContext
    ]
});
