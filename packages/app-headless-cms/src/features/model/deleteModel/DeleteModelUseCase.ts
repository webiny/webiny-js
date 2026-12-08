import { DeleteModelUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteModelRepository } from "./abstractions.js";

class DeleteModelUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteModelRepository.Interface) {}

    async execute(modelId: string, confirmation: string): UseCaseAbstraction.Return {
        return this.repository.execute(modelId, confirmation);
    }
}

export const DeleteModelUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteModelUseCaseImpl,
    dependencies: [DeleteModelRepository]
});
