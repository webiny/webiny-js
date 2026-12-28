import { StopMenuBuildRepository } from "./abstractions/index.js";
import { StopMenuBuildUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class StopMenuBuildUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: StopMenuBuildRepository.Interface) {}

    async execute(menuId: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId);
    }
}

export const StopMenuBuildUseCase = UseCaseAbstraction.createImplementation({
    implementation: StopMenuBuildUseCaseImpl,
    dependencies: [StopMenuBuildRepository]
});
