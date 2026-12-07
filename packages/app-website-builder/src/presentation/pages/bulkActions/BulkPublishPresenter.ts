import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import type { Page } from "~/domain/Page/Page.js";
import { BulkPublishPagesByIdsUseCase } from "~/features/pages/bulkPublishPagesByIds/abstractions.js";
import { BulkPublishPresenter as Abstraction } from "./abstractions.js";
import { toBulkActionResults } from "./toBulkActionResults.js";

class BulkPublishPresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(private bulkPublishPages: BulkPublishPagesByIdsUseCase.Interface) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: Page[]): Promise<void> {
        await this.state.run(async () => {
            const outcome = await this.bulkPublishPages.execute({ ids: items.map(i => i.id) });
            return toBulkActionResults(items, outcome, {
                success: "Page successfully published."
            });
        });
    }
}

export const BulkPublishPresenter = Abstraction.createImplementation({
    implementation: BulkPublishPresenterImpl,
    dependencies: [BulkPublishPagesByIdsUseCase]
});
