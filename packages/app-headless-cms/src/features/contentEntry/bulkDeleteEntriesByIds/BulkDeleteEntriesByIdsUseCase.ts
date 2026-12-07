import { Result } from "@webiny/feature/admin";
import { runForEachId } from "@webiny/app-admin/components/BulkActions/runForEachId.js";
import { BulkDeleteEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteEntryRepository } from "~/features/contentEntry/deleteEntry/abstractions.js";

class BulkDeleteEntriesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteEntryRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await runForEachId(params.ids, id =>
            this.repository.execute({ model: params.model, id })
        );

        return Result.ok({ items });
    }
}

export const BulkDeleteEntriesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkDeleteEntriesByIdsUseCaseImpl,
    dependencies: [DeleteEntryRepository]
});
