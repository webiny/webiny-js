import { Result } from "@webiny/feature/api";
import { CreateFileRepository as RepositoryAbstraction } from "./abstractions.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry";
import { FileModelProvider } from "~/domain/file/abstractions.js";
import type { File } from "~/domain/file/types.js";
import type { FileInput } from "~/domain/file/types.js";
import { EntryToFileMapper } from "../shared/EntryToFileMapper.js";
import { FileAlreadyExistsError } from "~/domain/file/errors.js";
import { FileNotAuthorizedError } from "~/domain/file/errors.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import { FileInputToEntryInputMapper } from "~/features/file/shared/FileInputToEntryInputMapper.js";

class CreateFileRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private createEntry: CreateEntryUseCase.Interface,
        private fileModelProvider: FileModelProvider.Interface
    ) {}

    async execute(data: FileInput): Promise<Result<File, RepositoryAbstraction.Error>> {
        const fileModel = await this.fileModelProvider.get();
        const result = await this.createEntry.execute(
            fileModel,
            FileInputToEntryInputMapper.toEntry(data),
            // A client may choose the file id; it must not replace an existing file.
            { failIfExists: true }
        );

        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/NotAuthorized") {
                return Result.fail(new FileNotAuthorizedError());
            }
            if (result.error.code === "Cms/Entry/AlreadyExists") {
                return Result.fail(new FileAlreadyExistsError({ key: data.key, id: data.id }));
            }

            return Result.fail(new FilePersistenceError(result.error));
        }

        const file = EntryToFileMapper.toFile(result.value);
        return Result.ok(file);
    }
}

export const CreateFileRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateFileRepositoryImpl,
    dependencies: [CreateEntryUseCase, FileModelProvider]
});
