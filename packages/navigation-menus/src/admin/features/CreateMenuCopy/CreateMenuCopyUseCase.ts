import type { CreateMenuCopyInput } from "./abstractions/index.js";
import { CreateMenuCopyRepository } from "./abstractions/index.js";
import { CreateMenuCopyUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class CreateMenuCopyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: CreateMenuCopyRepository.Interface) {}

    async execute(input: CreateMenuCopyInput): UseCaseAbstraction.Return {
        return this.repository.execute(input);
    }
}

export const CreateMenuCopyUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateMenuCopyUseCaseImpl,
    dependencies: [CreateMenuCopyRepository]
});
