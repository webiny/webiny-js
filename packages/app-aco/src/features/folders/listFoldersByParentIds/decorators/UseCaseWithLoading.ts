import { ListFoldersByParentIdsUseCase as UseCaseAbstraction } from "../abstractions.js";
import { FoldersLoadingRepository } from "~/features/folders/abstractions.js";
import { LoadedFoldersCache } from "~/features/folders/abstractions.js";
import { LoadingActionsEnum } from "~/types.js";

class ListFoldersByParentIdsUseCaseWithLoadingImpl implements UseCaseAbstraction.Interface {
    constructor(
        private loadingRepository: FoldersLoadingRepository.Interface,
        private loadedCache: LoadedFoldersCache.Interface,
        private decoratee: UseCaseAbstraction.Interface
    ) {}

    async execute(parentIds?: string[]): UseCaseAbstraction.Return {
        let action: string = LoadingActionsEnum.init;

        if (parentIds?.length) {
            action = parentIds
                .filter(parentId => !this.loadedCache.getItems().includes(parentId))
                .join(":");
        }

        const execution = this.decoratee.execute(parentIds);
        if (!action) {
            return execution;
        }

        return this.loadingRepository.runCallBack(execution, action);
    }
}

export const UseCaseWithLoading = UseCaseAbstraction.createDecorator({
    decorator: ListFoldersByParentIdsUseCaseWithLoadingImpl,
    dependencies: [FoldersLoadingRepository, LoadedFoldersCache]
});
