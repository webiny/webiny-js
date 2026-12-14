import { CreateMenuRepository } from "./abstractions.js";
import { CreateMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { type CreateMenuInput } from "./abstractions.js";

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
