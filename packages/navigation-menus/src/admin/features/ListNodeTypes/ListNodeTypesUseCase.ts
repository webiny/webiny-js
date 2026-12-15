import { ListNodeTypesRepository } from "./abstractions/index.js";
import { ListNodeTypesUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class ListNodeTypesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListNodeTypesRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const ListNodeTypesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListNodeTypesUseCaseImpl,
    dependencies: [ListNodeTypesRepository]
});
