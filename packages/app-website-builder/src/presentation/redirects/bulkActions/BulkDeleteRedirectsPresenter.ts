import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import { toBulkActionResults } from "@webiny/app-admin/components/BulkActions/toBulkActionResults.js";
import type { Redirect } from "~/domain/Redirect/Redirect.js";
import { BulkDeleteRedirectsByIdsUseCase } from "~/features/redirects/bulkDeleteRedirectsByIds/abstractions.js";
import { BulkDeleteRedirectsPresenter as Abstraction } from "./abstractions.js";
import { toBulkActionTargets } from "./toBulkActionTargets.js";

class BulkDeleteRedirectsPresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(private bulkDeleteRedirects: BulkDeleteRedirectsByIdsUseCase.Interface) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: Redirect[]): Promise<void> {
        await this.state.run(async () => {
            const outcome = await this.bulkDeleteRedirects.execute({
                ids: items.map(item => item.id)
            });
            return toBulkActionResults(toBulkActionTargets(items), outcome, {
                success: "Redirect successfully deleted."
            });
        });
    }
}

export const BulkDeleteRedirectsPresenter = Abstraction.createImplementation({
    implementation: BulkDeleteRedirectsPresenterImpl,
    dependencies: [BulkDeleteRedirectsByIdsUseCase]
});
