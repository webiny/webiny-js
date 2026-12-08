import { GetFolderUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetFolderRepository } from "./abstractions.js";

class GetFolderUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetFolderRepository.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        return this.repository.execute(id);
    }
}

export const GetFolderUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetFolderUseCaseImpl,
    dependencies: [GetFolderRepository]
});
