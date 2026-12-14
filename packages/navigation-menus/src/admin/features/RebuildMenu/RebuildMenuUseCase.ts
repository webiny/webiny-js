import { RebuildMenuRepository } from "./abstractions.js";
import { RebuildMenuUseCase as UseCaseAbstraction } from "./abstractions.js";

class RebuildMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: RebuildMenuRepository.Interface) {}

    async execute(menuId: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId);
    }
}

export const RebuildMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: RebuildMenuUseCaseImpl,
    dependencies: [RebuildMenuRepository]
});
