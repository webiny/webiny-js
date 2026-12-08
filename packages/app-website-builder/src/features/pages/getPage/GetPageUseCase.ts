import { GetPageUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetPageRepository } from "./abstractions.js";

class GetPageUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetPageRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params.id);
    }
}

export const GetPageUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetPageUseCaseImpl,
    dependencies: [GetPageRepository]
});
