import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import type { Page } from "~/domain/Page/Page.js";
import { BulkUnpublishPagesByIdsUseCase } from "~/features/pages/bulkUnpublishPagesByIds/abstractions.js";
import { BulkUnpublishPresenter as Abstraction } from "./abstractions.js";
import { BulkActionResult } from "@webiny/app-admin/components/BulkActions/BulkActionResult.js";

class BulkUnpublishPresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(private bulkUnpublishPages: BulkUnpublishPagesByIdsUseCase.Interface) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: Page[]): Promise<void> {
        await this.state.run(async () => {
            const outcome = await this.bulkUnpublishPages.execute({ ids: items.map(i => i.id) });
            return BulkActionResult.fromOutcome(
                items.map(page => ({ id: page.id, title: page.properties.title })),
                outcome,
                {
                    success: "Page successfully unpublished."
                }
            );
        });
    }
}

export const BulkUnpublishPresenter = Abstraction.createImplementation({
    implementation: BulkUnpublishPresenterImpl,
    dependencies: [BulkUnpublishPagesByIdsUseCase]
});
