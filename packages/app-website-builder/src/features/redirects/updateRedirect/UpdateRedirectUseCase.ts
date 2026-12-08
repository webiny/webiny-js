import { UpdateRedirectUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateRedirectRepository } from "./abstractions.js";

class UpdateRedirectUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UpdateRedirectRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const UpdateRedirectUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateRedirectUseCaseImpl,
    dependencies: [UpdateRedirectRepository]
});
