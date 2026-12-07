import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import { parseIdentifier } from "@webiny/utils/parseIdentifier.js";
import type { CmsContentEntry } from "~/types.js";
import { BulkDeleteEntriesByIdsUseCase } from "~/features/contentEntry/bulkDeleteEntriesByIds/abstractions.js";
import { BulkDeleteEntriesByQueryUseCase } from "~/features/contentEntry/bulkDeleteEntriesByQuery/abstractions.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { BulkDeletePresenter as Abstraction } from "./abstractions.js";
import { toBulkActionResults } from "./toBulkActionResults.js";

class BulkDeletePresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(
        private bulkDeleteByIds: BulkDeleteEntriesByIdsUseCase.Interface,
        private bulkDeleteByQuery: BulkDeleteEntriesByQueryUseCase.Interface,
        private modelAccessor: CmsModelContext.Interface
    ) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: CmsContentEntry[], allSelected: boolean): Promise<boolean> {
        const model = this.modelAccessor.getModel();

        await this.state.run(async () => {
            if (allSelected) {
                // A background task moves them to the trash: there is nothing to report per entry.
                const result = await this.bulkDeleteByQuery.execute({
                    model,
                    where: { id_in: items.map(i => i.id) }
                });
                if (result.isFail()) {
                    throw result.error;
                }
                return [];
            }

            // The trash takes the whole entry, so each item goes by its entry id.
            const outcome = await this.bulkDeleteByIds.execute({
                model,
                ids: items.map(i => parseIdentifier(i.id).id)
            });
            return toBulkActionResults(items, outcome, {
                success: "Entry successfully moved to trash.",
                // A trash a decorator cancelled (e.g. a review in progress) is not a server error.
                failure: error =>
                    error.is("Cms/Entry/ActionCancelled")
                        ? "The entry was not moved to trash."
                        : error.message
            });
        });

        return true;
    }
}

export const BulkDeletePresenter = Abstraction.createImplementation({
    implementation: BulkDeletePresenterImpl,
    dependencies: [BulkDeleteEntriesByIdsUseCase, BulkDeleteEntriesByQueryUseCase, CmsModelContext]
});
