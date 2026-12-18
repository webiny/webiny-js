import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import { BulkActionResult } from "@webiny/app-admin/components/BulkActions/BulkActionResult.js";
import type { Redirect } from "~/domain/Redirect/Redirect.js";
import { BulkMoveRedirectsByIdsUseCase } from "~/features/redirects/bulkMoveRedirectsByIds/abstractions.js";
import { BulkMoveRedirectsPresenter as Abstraction } from "./abstractions.js";

class BulkMoveRedirectsPresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(private bulkMoveRedirects: BulkMoveRedirectsByIdsUseCase.Interface) {}

    get vm() {
        return this.state.vm;
    }

    async execute(items: Redirect[], folderId: string): Promise<void> {
        await this.state.run(async () => {
            const outcome = await this.bulkMoveRedirects.execute({
                ids: items.map(item => item.id),
                folderId
            });
            return BulkActionResult.fromOutcome(
                items.map(redirect => ({ id: redirect.id, title: redirect.redirectFrom })),
                outcome,
                {
                    success: "Redirect successfully moved."
                }
            );
        });
    }
}

export const BulkMoveRedirectsPresenter = Abstraction.createImplementation({
    implementation: BulkMoveRedirectsPresenterImpl,
    dependencies: [BulkMoveRedirectsByIdsUseCase]
});
