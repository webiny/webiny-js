import { ListModelGroupsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListModelGroupsRepository } from "./abstractions.js";

class ListModelGroupsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListModelGroupsRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const ListModelGroupsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListModelGroupsUseCaseImpl,
    dependencies: [ListModelGroupsRepository]
});
