import { ListRedirectsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListRedirectsRepository } from "./abstractions.js";

class ListRedirectsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListRedirectsRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const ListRedirectsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListRedirectsUseCaseImpl,
    dependencies: [ListRedirectsRepository]
});
