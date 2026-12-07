import { Result } from "@webiny/feature/admin";
import { BulkItem } from "@webiny/app-admin/components/BulkActions/BulkItem.js";
import { BulkPublishEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PublishEntryRepository } from "~/features/contentEntry/publishEntry/abstractions.js";

class BulkPublishEntriesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: PublishEntryRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await BulkItem.collect(params.ids, id =>
            this.repository.execute({ model: params.model, revisionId: id })
        );

        return Result.ok(items);
    }
}

export const BulkPublishEntriesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkPublishEntriesByIdsUseCaseImpl,
    dependencies: [PublishEntryRepository]
});
