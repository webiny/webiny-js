import { DeleteFolderUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteFolderRepository } from "./abstractions.js";

class DeleteFolderUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteFolderRepository.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        return this.repository.execute(id);
    }
}

export const DeleteFolderUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteFolderUseCaseImpl,
    dependencies: [DeleteFolderRepository]
});
