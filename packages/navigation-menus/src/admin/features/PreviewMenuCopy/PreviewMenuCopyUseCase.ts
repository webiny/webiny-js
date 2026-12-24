import { PreviewMenuCopyRepository } from "./abstractions/index.js";
import { PreviewMenuCopyUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class PreviewMenuCopyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: PreviewMenuCopyRepository.Interface) {}

    async execute(menuId: string, language: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId, language);
    }
}

export const PreviewMenuCopyUseCase = UseCaseAbstraction.createImplementation({
    implementation: PreviewMenuCopyUseCaseImpl,
    dependencies: [PreviewMenuCopyRepository]
});
