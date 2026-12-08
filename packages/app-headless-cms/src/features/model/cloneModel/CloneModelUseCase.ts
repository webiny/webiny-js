import { CloneModelUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CloneModelRepository } from "./abstractions.js";

class CloneModelUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CloneModelRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const CloneModelUseCase = UseCaseAbstraction.createImplementation({
    implementation: CloneModelUseCaseImpl,
    dependencies: [CloneModelRepository]
});
