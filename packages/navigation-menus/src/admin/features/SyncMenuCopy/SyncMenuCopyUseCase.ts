import { SyncMenuCopyRepository } from "./abstractions/index.js";
import { SyncMenuCopyUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class SyncMenuCopyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: SyncMenuCopyRepository.Interface) {}

    async execute(menuId: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId);
    }
}

export const SyncMenuCopyUseCase = UseCaseAbstraction.createImplementation({
    implementation: SyncMenuCopyUseCaseImpl,
    dependencies: [SyncMenuCopyRepository]
});
