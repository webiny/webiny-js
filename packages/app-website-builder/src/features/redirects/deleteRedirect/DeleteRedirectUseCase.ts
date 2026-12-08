import { DeleteRedirectUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteRedirectRepository } from "./abstractions.js";

class DeleteRedirectUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteRedirectRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const DeleteRedirectUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteRedirectUseCaseImpl,
    dependencies: [DeleteRedirectRepository]
});
