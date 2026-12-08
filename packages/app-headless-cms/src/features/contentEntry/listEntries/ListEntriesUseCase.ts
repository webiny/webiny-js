import { ListEntriesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListEntriesRepository } from "./abstractions.js";

class ListEntriesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListEntriesRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const ListEntriesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListEntriesUseCaseImpl,
    dependencies: [ListEntriesRepository]
});
