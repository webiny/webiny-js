import { GetModelUseCase as UseCaseAbstraction, GetModelRepository } from "./abstractions.js";

class GetModelUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetModelRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const GetModelUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetModelUseCaseImpl,
    dependencies: [GetModelRepository]
});
