import { FoldersLoadingRepository } from "../abstractions.js";
import { LoadFolderHierarchyUseCase as UseCaseAbstraction } from "./abstractions.js";
import { LoadingActionsEnum } from "~/types.js";

class LoadFolderHierarchyUseCaseWithLoadingImpl implements UseCaseAbstraction.Interface {
    constructor(
        private loadingRepository: FoldersLoadingRepository.Interface,
        private decoratee: UseCaseAbstraction.Interface
    ) {}

    async execute(id: string): UseCaseAbstraction.Return {
        const execution = this.decoratee.execute(id);
        return this.loadingRepository.runCallBack(execution, LoadingActionsEnum.init);
    }
}

export const LoadFolderHierarchyUseCaseWithLoading = UseCaseAbstraction.createDecorator({
    decorator: LoadFolderHierarchyUseCaseWithLoadingImpl,
    dependencies: [FoldersLoadingRepository]
});
