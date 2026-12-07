import { Result } from "@webiny/feature/admin";
import { runForEachId } from "@webiny/app-admin/components/BulkActions/runForEachId.js";
import { UpdateFileRepository } from "~/features/updateFile/abstractions.js";
import { BulkMoveFilesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";

class BulkMoveFilesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UpdateFileRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await runForEachId(params.ids, id =>
            // No `fields`: the repository then asks for the file fields the File Manager loads.
            this.repository.execute({
                id,
                data: { location: { folderId: params.folderId } },
                fields: []
            })
        );

        return Result.ok({ items });
    }
}

export const BulkMoveFilesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkMoveFilesByIdsUseCaseImpl,
    dependencies: [UpdateFileRepository]
});
