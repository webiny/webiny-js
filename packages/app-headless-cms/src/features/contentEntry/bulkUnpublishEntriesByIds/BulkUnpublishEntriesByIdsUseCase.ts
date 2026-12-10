import { Result } from "@webiny/feature/admin";
import { BulkItem } from "@webiny/app-admin/components/BulkActions/BulkItem.js";
import { BulkUnpublishEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UnpublishEntryRepository } from "~/features/contentEntry/unpublishEntry/abstractions.js";

class BulkUnpublishEntriesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UnpublishEntryRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await BulkItem.collect(params.ids, id =>
            this.repository.execute({ model: params.model, revisionId: id })
        );

        return Result.ok(items);
    }
}

export const BulkUnpublishEntriesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkUnpublishEntriesByIdsUseCaseImpl,
    dependencies: [UnpublishEntryRepository]
});
