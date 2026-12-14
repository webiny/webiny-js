import { DetachMenuCopyRepository } from "./abstractions.js";
import { DetachMenuCopyUseCase as UseCaseAbstraction } from "./abstractions.js";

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
