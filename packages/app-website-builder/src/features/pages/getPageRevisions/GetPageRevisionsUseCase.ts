import { GetPageRevisionsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetPageRevisionsRepository } from "./abstractions.js";

class GetPageRevisionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetPageRevisionsRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params.entryId);
    }
}

export const GetPageRevisionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetPageRevisionsUseCaseImpl,
    dependencies: [GetPageRevisionsRepository]
});
