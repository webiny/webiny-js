import { GetMenuCopiesRepository } from "./abstractions/index.js";
import { GetMenuCopiesUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class GetMenuCopiesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetMenuCopiesRepository.Interface) {}

    async execute(menuId: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId);
    }
}

export const GetMenuCopiesUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuCopiesUseCaseImpl,
    dependencies: [GetMenuCopiesRepository]
});
