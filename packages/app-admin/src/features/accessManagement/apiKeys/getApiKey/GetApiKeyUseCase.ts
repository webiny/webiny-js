import { GetApiKeyUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetApiKeyRepository } from "./abstractions.js";

class GetApiKeyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetApiKeyRepository.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        return this.repository.execute(id);
    }
}

export const GetApiKeyUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetApiKeyUseCaseImpl,
    dependencies: [GetApiKeyRepository]
});
