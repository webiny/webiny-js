import { RestoreMenuNodesRepository } from "./abstractions.js";
import { RestoreMenuNodesUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { RestoreMenuNodesInput } from "./abstractions.js";

class RestoreMenuNodesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: RestoreMenuNodesRepository.Interface) {}

    async execute(input: RestoreMenuNodesInput): UseCaseAbstraction.Return {
        return this.repository.execute(input);
    }
}

export const RestoreMenuNodesUseCase = UseCaseAbstraction.createImplementation({
    implementation: RestoreMenuNodesUseCaseImpl,
    dependencies: [RestoreMenuNodesRepository]
});
