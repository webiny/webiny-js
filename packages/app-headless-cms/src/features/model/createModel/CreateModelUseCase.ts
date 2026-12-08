import { CreateModelUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateModelRepository } from "./abstractions.js";

class CreateModelUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CreateModelRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const CreateModelUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateModelUseCaseImpl,
    dependencies: [CreateModelRepository]
});
