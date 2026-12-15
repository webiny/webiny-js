import { RebuildAllMenusRepository } from "./abstractions/index.js";
import { RebuildAllMenusUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class RebuildAllMenusUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: RebuildAllMenusRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const RebuildAllMenusUseCase = UseCaseAbstraction.createImplementation({
    implementation: RebuildAllMenusUseCaseImpl,
    dependencies: [RebuildAllMenusRepository]
});
