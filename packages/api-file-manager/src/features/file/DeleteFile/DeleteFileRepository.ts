import { Result } from "@webiny/feature/api";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry";
import { DeleteFileRepository as RepositoryAbstraction } from "./abstractions.js";
import { FileModelProvider } from "~/domain/file/abstractions.js";
import { FileNotFoundError } from "~/domain/file/errors.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import { File } from "~/domain/file/types.js";

class DeleteFileRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private deleteEntry: DeleteEntryUseCase.Interface,
        private fileModelProvider: FileModelProvider.Interface
    ) {}

    async delete(file: File): Promise<Result<void, RepositoryAbstraction.Error>> {
        // Files are not versioned, so we're always deleting the same revision
        const entryId = `${file.id}#0001`;

        const fileModel = await this.fileModelProvider.get();
        const result = await this.deleteEntry.execute(fileModel, entryId);

        if (result.isFail()) {
            const error = result.error;
            if (error.code === "Cms/Entry/NotFound") {
                return Result.fail(new FileNotFoundError(file.id));
            }
            return Result.fail(new FilePersistenceError(result.error));
        }

        return Result.ok();
    }
}

export const DeleteFileRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteFileRepositoryImpl,
    dependencies: [DeleteEntryUseCase, FileModelProvider]
});
