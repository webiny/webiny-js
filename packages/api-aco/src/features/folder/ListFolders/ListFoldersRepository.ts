import { Result } from "@webiny/feature/api";
import { type IListFoldersRepository } from "./abstractions.js";
import { ListFoldersRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries";
import { FolderModelProvider } from "~/domain/folder/abstractions.js";
import type { CmsEntryFolder } from "~/folder/folder.types.js";
import type { ListFoldersParams } from "~/folder/folder.types.js";
import { EntryToFolderMapper } from "../shared/EntryToFolderMapper.js";
import { FolderPersistenceError } from "~/domain/folder/errors.js";
import { createListSort } from "~/utils/createListSort.js";
import type { ListSort } from "~/types.js";
import { CmsSortMapper } from "@webiny/api-headless-cms";
import { CmsWhereMapper } from "@webiny/api-headless-cms";

class ListFoldersRepositoryImpl implements IListFoldersRepository {
    constructor(
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private folderModelProvider: FolderModelProvider.Interface,
        private cmsWhereMapper: CmsWhereMapper.Interface,
        private cmsSortMapper: CmsSortMapper.Interface
    ) {}

    async execute(params: ListFoldersParams): RepositoryAbstraction.Return {
        const folderModel = await this.folderModelProvider.get();
        const { sort, where } = params;

        const listSort =
            sort ||
            ({
                values_title: "ASC"
            } as unknown as ListSort);

        const result = await this.listLatestEntries.execute<CmsEntryFolder>(folderModel, {
            ...params,
            sort: this.cmsSortMapper.map({
                input: createListSort(listSort),
                fields: folderModel.fields
            }),
            where: this.cmsWhereMapper.map({
                input: where,
                fields: folderModel.fields
            })
        });

        if (result.isFail()) {
            return Result.fail(new FolderPersistenceError(result.error));
        }

        const { entries, meta } = result.value;
        const folders = entries.map(entry => EntryToFolderMapper.toFolder(entry));
        return Result.ok({ folders, meta });
    }
}

export const ListFoldersRepository = RepositoryAbstraction.createImplementation({
    implementation: ListFoldersRepositoryImpl,
    dependencies: [ListLatestEntriesUseCase, FolderModelProvider, CmsWhereMapper, CmsSortMapper]
});
