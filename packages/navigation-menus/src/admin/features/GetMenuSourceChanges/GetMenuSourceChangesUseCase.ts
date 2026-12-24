import { GetMenuSourceChangesRepository } from "./abstractions/index.js";
import { GetMenuSourceChangesUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class GetMenuSourceChangesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetMenuSourceChangesRepository.Interface) {}

    async execute(menuId: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId);
    }
}

export const GetMenuSourceChangesUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuSourceChangesUseCaseImpl,
    dependencies: [GetMenuSourceChangesRepository]
});
