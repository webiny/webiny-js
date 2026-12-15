import { CreateMenuRepository } from "./abstractions/index.js";
import { CreateMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import type { CreateMenuInput } from "./abstractions/index.js";

class CreateMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: CreateMenuRepository.Interface) {}

    async execute(input: CreateMenuInput): UseCaseAbstraction.Return {
        return this.repository.execute(input);
    }
}

export const CreateMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateMenuUseCaseImpl,
    dependencies: [CreateMenuRepository]
});
