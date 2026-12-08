import { DeleteEntryRevisionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteEntryRevisionRepository } from "./abstractions.js";

class DeleteEntryRevisionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeleteEntryRevisionRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const DeleteEntryRevisionUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteEntryRevisionUseCaseImpl,
    dependencies: [DeleteEntryRevisionRepository]
});
