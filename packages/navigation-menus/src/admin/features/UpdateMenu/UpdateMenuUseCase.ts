import { UpdateMenuRepository } from "./abstractions.js";
import { UpdateMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { type UpdateMenuInput } from "./abstractions.js";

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
