import { UpdateModelUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateModelRepository } from "./abstractions.js";

class UpdateModelUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UpdateModelRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const UpdateModelUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateModelUseCaseImpl,
    dependencies: [UpdateModelRepository]
});
