import { GetMenuBuildStatusRepository } from "./abstractions.js";
import { GetMenuBuildStatusUseCase as UseCaseAbstraction } from "./abstractions.js";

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
