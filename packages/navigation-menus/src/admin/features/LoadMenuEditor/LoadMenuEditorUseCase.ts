import { LoadMenuEditorRepository } from "./abstractions.js";
import { LoadMenuEditorUseCase as UseCaseAbstraction } from "./abstractions.js";

class LoadMenuEditorUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: LoadMenuEditorRepository.Interface) {}

    async execute(menuId: string, revision: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId, revision);
    }
}

export const LoadMenuEditorUseCase = UseCaseAbstraction.createImplementation({
    implementation: LoadMenuEditorUseCaseImpl,
    dependencies: [LoadMenuEditorRepository]
});
