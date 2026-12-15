import { GetCodeChangesRepository } from "./abstractions/index.js";
import { GetCodeChangesUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class GetCodeChangesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetCodeChangesRepository.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        return this.repository.execute();
    }
}

export const GetCodeChangesUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetCodeChangesUseCaseImpl,
    dependencies: [GetCodeChangesRepository]
});
