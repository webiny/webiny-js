import { Result } from "@webiny/feature/admin";
import { BulkItem } from "@webiny/app-admin/components/BulkActions/BulkItem.js";
import { DeleteRedirectRepository } from "~/features/redirects/deleteRedirect/abstractions.js";
import { BulkDeleteRedirectsByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";

class BulkDeleteRedirectsByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteRedirectRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await BulkItem.collect(params.ids, id => this.repository.execute({ id }));

        return Result.ok(items);
    }
}

export const BulkDeleteRedirectsByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkDeleteRedirectsByIdsUseCaseImpl,
    dependencies: [DeleteRedirectRepository]
});
