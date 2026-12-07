import { Result } from "@webiny/feature/admin";
import { runForEachId } from "@webiny/app-admin/components/BulkActions/runForEachId.js";
import { BulkUnpublishEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UnpublishEntryRepository } from "~/features/contentEntry/unpublishEntry/abstractions.js";

class BulkUnpublishEntriesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UnpublishEntryRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await runForEachId(params.ids, id =>
            this.repository.execute({ model: params.model, revisionId: id })
        );

        return Result.ok({ items });
    }
}

export const BulkUnpublishEntriesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkUnpublishEntriesByIdsUseCaseImpl,
    dependencies: [UnpublishEntryRepository]
});
