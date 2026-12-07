import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import type { Page } from "~/domain/Page/Page.js";
import { BulkMovePagesByIdsUseCase } from "~/features/pages/bulkMovePagesByIds/abstractions.js";
import { BulkMovePresenter as Abstraction } from "./abstractions.js";
import { toBulkActionResults } from "./toBulkActionResults.js";

class BulkMovePresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(private bulkMovePages: BulkMovePagesByIdsUseCase.Interface) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: Page[], folderId: string): Promise<void> {
        await this.state.run(async () => {
            const outcome = await this.bulkMovePages.execute({
                ids: items.map(i => i.id),
                folderId
            });
            return toBulkActionResults(items, outcome, {
                success: "Page successfully moved."
            });
        });
    }
}

export const BulkMovePresenter = Abstraction.createImplementation({
    implementation: BulkMovePresenterImpl,
    dependencies: [BulkMovePagesByIdsUseCase]
});
