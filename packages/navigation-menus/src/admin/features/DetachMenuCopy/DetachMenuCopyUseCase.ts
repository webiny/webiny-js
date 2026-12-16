import { DetachMenuCopyRepository } from "./abstractions/index.js";
import { DetachMenuCopyUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class DetachMenuCopyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: DetachMenuCopyRepository.Interface) {}

    async execute(menuId: string, slug: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId, slug);
    }
}

export const DetachMenuCopyUseCase = UseCaseAbstraction.createImplementation({
    implementation: DetachMenuCopyUseCaseImpl,
    dependencies: [DetachMenuCopyRepository]
});
