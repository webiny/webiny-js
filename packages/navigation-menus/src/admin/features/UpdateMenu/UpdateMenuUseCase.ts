import { UpdateMenuRepository } from "./abstractions/index.js";
import { UpdateMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import type { UpdateMenuInput } from "./abstractions/index.js";

class UpdateMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: UpdateMenuRepository.Interface) {}

    async execute(input: UpdateMenuInput): UseCaseAbstraction.Return {
        return this.repository.execute(input);
    }
}

export const UpdateMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateMenuUseCaseImpl,
    dependencies: [UpdateMenuRepository]
});
