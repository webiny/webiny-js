import { ListFolderOptionsRepository } from "./abstractions/index.js";
import { ListFolderOptionsUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class ListFolderOptionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListFolderOptionsRepository.Interface) {}

    async execute(type: string): UseCaseAbstraction.Return {
        return this.repository.execute(type);
    }
}

export const ListFolderOptionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListFolderOptionsUseCaseImpl,
    dependencies: [ListFolderOptionsRepository]
});
