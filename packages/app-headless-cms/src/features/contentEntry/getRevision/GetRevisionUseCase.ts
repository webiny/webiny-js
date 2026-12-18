import { GetRevisionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetRevisionRepository } from "./abstractions.js";

class GetRevisionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetRevisionRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const GetRevisionUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetRevisionUseCaseImpl,
    dependencies: [GetRevisionRepository]
});
