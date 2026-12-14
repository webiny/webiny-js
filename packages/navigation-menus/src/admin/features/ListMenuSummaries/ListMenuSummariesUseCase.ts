import { ListMenuSummariesRepository } from "./abstractions.js";
import { ListMenuSummariesUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListMenuSummariesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListMenuSummariesRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const ListMenuSummariesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListMenuSummariesUseCaseImpl,
    dependencies: [ListMenuSummariesRepository]
});
