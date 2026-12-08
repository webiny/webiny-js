import { MoveEntryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { MoveEntryRepository } from "./abstractions.js";

class MoveEntryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: MoveEntryRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const MoveEntryUseCase = UseCaseAbstraction.createImplementation({
    implementation: MoveEntryUseCaseImpl,
    dependencies: [MoveEntryRepository]
});
