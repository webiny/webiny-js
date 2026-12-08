import { DeleteFileUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteFileRepository } from "./abstractions.js";
import { type DeleteFileUseCaseParams } from "./abstractions.js";

class DeleteFileUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteFileRepository.Interface) {}

    async execute(params: DeleteFileUseCaseParams): UseCaseAbstraction.Return {
        return this.repository.execute({ id: params.id });
    }
}

export const DeleteFileUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteFileUseCaseImpl,
    dependencies: [DeleteFileRepository]
});
