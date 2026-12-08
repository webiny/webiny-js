import { CreateModelGroupUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateModelGroupRepository } from "./abstractions.js";

class CreateModelGroupUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CreateModelGroupRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const CreateModelGroupUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateModelGroupUseCaseImpl,
    dependencies: [CreateModelGroupRepository]
});
