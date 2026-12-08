import { DeleteModelGroupUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteModelGroupRepository } from "./abstractions.js";

class DeleteModelGroupUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteModelGroupRepository.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        return this.repository.execute(id);
    }
}

export const DeleteModelGroupUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteModelGroupUseCaseImpl,
    dependencies: [DeleteModelGroupRepository]
});
