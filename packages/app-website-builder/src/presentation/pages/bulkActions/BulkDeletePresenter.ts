import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import type { Page } from "~/domain/Page/Page.js";
import { BulkDeletePagesByIdsUseCase } from "~/features/pages/bulkDeletePagesByIds/abstractions.js";
import { BulkDeletePresenter as Abstraction } from "./abstractions.js";
import { BulkActionResult } from "@webiny/app-admin/components/BulkActions/BulkActionResult.js";

class BulkDeletePresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(private bulkDeletePages: BulkDeletePagesByIdsUseCase.Interface) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: Page[]): Promise<void> {
        await this.state.run(async () => {
            const outcome = await this.bulkDeletePages.execute({
                ids: items.map(i => i.id),
                permanently: false
            });
            return BulkActionResult.fromOutcome(
                items.map(page => ({ id: page.id, title: page.properties.title })),
                outcome,
                {
                    success: "Page successfully deleted.",
                    // A delete a decorator cancelled (e.g. a review in progress) is not a server error.
                    failure: error =>
                        error.is("WebsiteBuilder/Page/ActionCancelled")
                            ? "The page was not deleted."
                            : error.message
                }
            );
        });
    }
}

export const BulkDeletePresenter = Abstraction.createImplementation({
    implementation: BulkDeletePresenterImpl,
    dependencies: [BulkDeletePagesByIdsUseCase]
});
