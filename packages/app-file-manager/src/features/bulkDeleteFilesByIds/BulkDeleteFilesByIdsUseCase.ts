import { Result } from "@webiny/feature/admin";
import { BulkItem } from "@webiny/app-admin/components/BulkActions/BulkItem.js";
import { DeleteFileRepository } from "~/features/deleteFile/abstractions.js";
import { BulkDeleteFilesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";

class BulkDeleteFilesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteFileRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await BulkItem.collect(params.ids, id => this.repository.execute({ id }));

        return Result.ok(items);
    }
}

export const BulkDeleteFilesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkDeleteFilesByIdsUseCaseImpl,
    dependencies: [DeleteFileRepository]
});
