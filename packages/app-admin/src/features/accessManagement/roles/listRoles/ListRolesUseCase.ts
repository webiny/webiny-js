import { ListRolesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListRolesRepository } from "./abstractions.js";

class ListRolesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListRolesRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const ListRolesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListRolesUseCaseImpl,
    dependencies: [ListRolesRepository]
});
