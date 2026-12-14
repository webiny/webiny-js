import { ListNodeFieldsRepository } from "./abstractions.js";
import { ListNodeFieldsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListNodeFieldsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListNodeFieldsRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const ListNodeFieldsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListNodeFieldsUseCaseImpl,
    dependencies: [ListNodeFieldsRepository]
});
