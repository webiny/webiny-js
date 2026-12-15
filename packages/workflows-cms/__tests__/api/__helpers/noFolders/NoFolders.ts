import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import { ListFoldersUseCase } from "@webiny/api-aco/features/folder/ListFolders/index.js";

class NoFolders implements ListFoldersUseCase.Interface {
    public async execute(): ListFoldersUseCase.Return {
        return Result.ok({
            folders: [],
            meta: { cursor: null, totalCount: 0, hasMoreItems: false }
        });
    }
}

export const registerNoFolderList = (container: Container): void => {
    container.registerInstance(ListFoldersUseCase, new NoFolders());
};
