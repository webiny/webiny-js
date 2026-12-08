import { UpdateModelGroupUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateModelGroupRepository } from "./abstractions.js";

class UpdateModelGroupUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UpdateModelGroupRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const UpdateModelGroupUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateModelGroupUseCaseImpl,
    dependencies: [UpdateModelGroupRepository]
});
