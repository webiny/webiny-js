import { ListModelsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListModelsRepository } from "./abstractions.js";

class ListModelsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListModelsRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const ListModelsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListModelsUseCaseImpl,
    dependencies: [ListModelsRepository]
});
