import type { DuplicateMenuGroupInput } from "./abstractions/index.js";
import { DuplicateMenuGroupRepository } from "./abstractions/index.js";
import { DuplicateMenuGroupUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class DuplicateMenuGroupUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: DuplicateMenuGroupRepository.Interface) {}

    async execute(input: DuplicateMenuGroupInput): UseCaseAbstraction.Return {
        return this.repository.execute(input);
    }
}

export const DuplicateMenuGroupUseCase = UseCaseAbstraction.createImplementation({
    implementation: DuplicateMenuGroupUseCaseImpl,
    dependencies: [DuplicateMenuGroupRepository]
});
