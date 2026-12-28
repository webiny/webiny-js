import { GetMenuBuildStatusRepository } from "./abstractions/index.js";
import { GetMenuBuildStatusUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class GetMenuBuildStatusUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetMenuBuildStatusRepository.Interface) {}

    async execute(menuId: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId);
    }
}

export const GetMenuBuildStatusUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuBuildStatusUseCaseImpl,
    dependencies: [GetMenuBuildStatusRepository]
});
