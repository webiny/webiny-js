import { CreateRedirectUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateRedirectRepository } from "./abstractions.js";

class CreateRedirectUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CreateRedirectRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const CreateRedirectUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateRedirectUseCaseImpl,
    dependencies: [CreateRedirectRepository]
});
