import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import { BulkActionResult } from "@webiny/app-admin/components/BulkActions/BulkActionResult.js";
import type { Redirect } from "~/domain/Redirect/Redirect.js";
import { BulkDeleteRedirectsByIdsUseCase } from "~/features/redirects/bulkDeleteRedirectsByIds/abstractions.js";
import { BulkDeleteRedirectsPresenter as Abstraction } from "./abstractions.js";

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
            return BulkActionResult.fromOutcome(
                items.map(redirect => ({ id: redirect.id, title: redirect.redirectFrom })),
                outcome,
                {
                    success: "Redirect successfully deleted."
                }
            );
        });
    }
}

export const BulkDeleteRedirectsPresenter = Abstraction.createImplementation({
    implementation: BulkDeleteRedirectsPresenterImpl,
    dependencies: [BulkDeleteRedirectsByIdsUseCase]
});
