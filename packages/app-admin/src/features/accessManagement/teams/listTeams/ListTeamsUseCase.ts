import { ListTeamsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListTeamsRepository } from "./abstractions.js";

class ListTeamsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListTeamsRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const ListTeamsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListTeamsUseCaseImpl,
    dependencies: [ListTeamsRepository]
});
