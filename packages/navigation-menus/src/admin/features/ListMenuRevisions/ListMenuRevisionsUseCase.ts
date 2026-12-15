import { ListMenuRevisionsRepository } from "./abstractions/index.js";
import { ListMenuRevisionsUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class ListMenuRevisionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListMenuRevisionsRepository.Interface) {}

    async execute(menuId: string): UseCaseAbstraction.Return {
        return this.repository.execute(menuId);
    }
}

export const ListMenuRevisionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListMenuRevisionsUseCaseImpl,
    dependencies: [ListMenuRevisionsRepository]
});
