import type { CreateMenuCopyInput } from "./abstractions.js";
import { CreateMenuCopyRepository } from "./abstractions.js";
import { CreateMenuCopyUseCase as UseCaseAbstraction } from "./abstractions.js";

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
