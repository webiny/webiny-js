import { Result } from "@webiny/feature/api";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import { PendingUploadModelProvider } from "../shared/abstractions.js";
import { DeletePendingUploadRepository as RepositoryAbstraction } from "./abstractions.js";

class DeletePendingUploadRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private deleteEntry: DeleteEntryUseCase.Interface,
        private modelProvider: PendingUploadModelProvider.Interface
    ) {}

    async execute(id: string): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await this.deleteEntry.execute(model.value, id, { permanently: true });
        // Already gone is what the caller wanted.
        if (result.isFail() && result.error.code !== "Cms/Entry/NotFound") {
            return Result.fail(new FilePersistenceError(result.error));
        }
        return Result.ok();
    }
}

export const DeletePendingUploadRepository = RepositoryAbstraction.createImplementation({
    implementation: DeletePendingUploadRepositoryImpl,
    dependencies: [DeleteEntryUseCase, PendingUploadModelProvider]
});
