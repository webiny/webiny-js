import { DeleteApiKeyUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteApiKeyRepository } from "./abstractions.js";

class DeleteApiKeyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteApiKeyRepository.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        return this.repository.execute(id);
    }
}

export const DeleteApiKeyUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteApiKeyUseCaseImpl,
    dependencies: [DeleteApiKeyRepository]
});
