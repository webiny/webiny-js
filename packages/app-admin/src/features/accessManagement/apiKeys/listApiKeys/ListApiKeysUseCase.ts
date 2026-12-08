import { ListApiKeysUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListApiKeysRepository } from "./abstractions.js";

class ListApiKeysUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListApiKeysRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const ListApiKeysUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListApiKeysUseCaseImpl,
    dependencies: [ListApiKeysRepository]
});
