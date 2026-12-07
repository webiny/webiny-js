import { Result } from "@webiny/feature/admin";
import { BulkItem } from "@webiny/app-admin/components/BulkActions/BulkItem.js";
import { BulkMoveEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { MoveEntryRepository } from "~/features/contentEntry/moveEntry/abstractions.js";

class BulkMoveEntriesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: MoveEntryRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await BulkItem.collect(params.ids, id =>
            this.repository.execute({ model: params.model, id, folderId: params.folderId })
        );

        return Result.ok(items);
    }
}

export const BulkMoveEntriesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkMoveEntriesByIdsUseCaseImpl,
    dependencies: [MoveEntryRepository]
});
