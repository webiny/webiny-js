import { CreateRevisionFromUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateRevisionFromRepository } from "./abstractions.js";

class CreateRevisionFromUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CreateRevisionFromRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const CreateRevisionFromUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateRevisionFromUseCaseImpl,
    dependencies: [CreateRevisionFromRepository]
});
