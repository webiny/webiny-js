import { GetMenuRepository } from "./abstractions/index.js";
import { GetMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class GetMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetMenuRepository.Interface) {}

    async execute(menuId: string, revision: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId, revision);
    }
}

export const GetMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuUseCaseImpl,
    dependencies: [GetMenuRepository]
});
