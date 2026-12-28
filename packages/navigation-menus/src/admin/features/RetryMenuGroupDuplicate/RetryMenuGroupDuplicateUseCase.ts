import { RetryMenuGroupDuplicateRepository } from "./abstractions/index.js";
import { RetryMenuGroupDuplicateUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class RetryMenuGroupDuplicateUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: RetryMenuGroupDuplicateRepository.Interface) {}

    async execute(groupId: string): UseCaseAbstraction.Return {
        return this.repository.execute(groupId);
    }
}

export const RetryMenuGroupDuplicateUseCase = UseCaseAbstraction.createImplementation({
    implementation: RetryMenuGroupDuplicateUseCaseImpl,
    dependencies: [RetryMenuGroupDuplicateRepository]
});
