import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import type { Page } from "~/domain/Page/Page.js";
import { BulkPublishPagesByIdsUseCase } from "~/features/pages/bulkPublishPagesByIds/abstractions.js";
import { BulkPublishPresenter as Abstraction } from "./abstractions.js";
import { BulkActionResult } from "@webiny/app-admin/components/BulkActions/BulkActionResult.js";

class BulkPublishPresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(private bulkPublishPages: BulkPublishPagesByIdsUseCase.Interface) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: Page[]): Promise<void> {
        await this.state.run(async () => {
            const outcome = await this.bulkPublishPages.execute({ ids: items.map(i => i.id) });
            return BulkActionResult.fromOutcome(
                items.map(page => ({ id: page.id, title: page.properties.title })),
                outcome,
                {
                    success: "Page successfully published."
                }
            );
        });
    }
}

export const BulkPublishPresenter = Abstraction.createImplementation({
    implementation: BulkPublishPresenterImpl,
    dependencies: [BulkPublishPagesByIdsUseCase]
});
