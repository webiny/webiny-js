import { ListFoldersUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListFoldersRepository } from "./abstractions.js";

class ListFoldersUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListFoldersRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const ListFoldersUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListFoldersUseCaseImpl,
    dependencies: [ListFoldersRepository]
});
