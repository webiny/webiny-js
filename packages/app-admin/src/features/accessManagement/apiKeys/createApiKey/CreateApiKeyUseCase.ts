import { CreateApiKeyUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateApiKeyRepository } from "./abstractions.js";
import { type ICreateApiKeyData } from "./abstractions.js";

class CreateApiKeyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CreateApiKeyRepository.Interface) {}

    async execute(data: ICreateApiKeyData): UseCaseAbstraction.Return {
        return this.repository.execute(data);
    }
}

export const CreateApiKeyUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateApiKeyUseCaseImpl,
    dependencies: [CreateApiKeyRepository]
});
