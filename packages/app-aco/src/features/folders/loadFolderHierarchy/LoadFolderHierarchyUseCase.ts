import { LoadFolderHierarchyUseCase as UseCaseAbstraction } from "./abstractions.js";
import { LoadFolderHierarchyRepository } from "./abstractions.js";

class LoadFolderHierarchyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: LoadFolderHierarchyRepository.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        return this.repository.execute(id);
    }
}

export const LoadFolderHierarchyUseCase = UseCaseAbstraction.createImplementation({
    implementation: LoadFolderHierarchyUseCaseImpl,
    dependencies: [LoadFolderHierarchyRepository]
});
