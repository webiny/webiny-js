import type { DuplicateMenuGroupInput } from "./abstractions.js";
import { DuplicateMenuGroupRepository } from "./abstractions.js";
import { DuplicateMenuGroupUseCase as UseCaseAbstraction } from "./abstractions.js";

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
