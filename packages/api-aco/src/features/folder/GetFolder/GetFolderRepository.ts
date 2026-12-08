import { Result } from "@webiny/feature/api";
import { GetFolderRepository as RepositoryAbstraction } from "./abstractions.js";
import { type IGetFolderRepository } from "./abstractions.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById";
import { FolderModelProvider } from "~/domain/folder/abstractions.js";
import type { CmsEntryFolder } from "~/folder/folder.types.js";
import type { Folder } from "~/folder/folder.types.js";
import { EntryToFolderMapper } from "../shared/EntryToFolderMapper.js";
import { FolderNotFoundError } from "~/domain/folder/errors.js";
import { FolderPersistenceError } from "~/domain/folder/errors.js";
import { EntryId } from "@webiny/api-headless-cms/exports/api/cms/entry.js";

class GetFolderRepositoryImpl implements IGetFolderRepository {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private folderModelProvider: FolderModelProvider.Interface
    ) {}

    async execute(id: string): Promise<Result<Folder, RepositoryAbstraction.Error>> {
        const folderModel = await this.folderModelProvider.get();
        const entryId = EntryId.from(id);
        const result = await this.getEntryById.execute<CmsEntryFolder>(
            folderModel,
            entryId.toString()
        );

        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.fail(new FolderNotFoundError(id));
            }

            return Result.fail(new FolderPersistenceError(result.error));
        }

        const folder = EntryToFolderMapper.toFolder(result.value);
        return Result.ok(folder);
    }
}

export const GetFolderRepository = RepositoryAbstraction.createImplementation({
    implementation: GetFolderRepositoryImpl,
    dependencies: [GetEntryByIdUseCase, FolderModelProvider]
});
