import { ListFoldersByParentIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListFoldersByParentIdsRepository } from "./abstractions.js";
import { ROOT_FOLDER } from "~/constants.js";

class ListFoldersByParentIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListFoldersByParentIdsRepository.Interface) {}

    async execute(parentIds?: string[]): UseCaseAbstraction.Return {
        const ids = getParentIds(parentIds);
        return this.repository.execute(ids);
    }
}

function getParentIds(parentIds?: string[]) {
    if (!parentIds) {
        return [ROOT_FOLDER];
    }

    return parentIds;
}

export const ListFoldersByParentIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListFoldersByParentIdsUseCaseImpl,
    dependencies: [ListFoldersByParentIdsRepository]
});
