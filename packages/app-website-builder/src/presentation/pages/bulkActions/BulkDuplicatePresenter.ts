import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import type { Page } from "~/domain/Page/Page.js";
import { BulkDuplicatePagesByIdsUseCase } from "~/features/pages/bulkDuplicatePagesByIds/abstractions.js";
import { BulkDuplicatePresenter as Abstraction } from "./abstractions.js";
import { toBulkActionResults } from "./toBulkActionResults.js";

class BulkDuplicatePresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(private bulkDuplicatePages: BulkDuplicatePagesByIdsUseCase.Interface) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: Page[]): Promise<void> {
        await this.state.run(async () => {
            const outcome = await this.bulkDuplicatePages.execute({ ids: items.map(i => i.id) });
            return toBulkActionResults(items, outcome, {
                success: "Page successfully duplicated."
            });
        });
    }
}

export const BulkDuplicatePresenter = Abstraction.createImplementation({
    implementation: BulkDuplicatePresenterImpl,
    dependencies: [BulkDuplicatePagesByIdsUseCase]
});
