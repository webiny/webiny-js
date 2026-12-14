import { DeleteMenuRevisionRepository } from "./abstractions.js";
import { DeleteMenuRevisionUseCase as UseCaseAbstraction } from "./abstractions.js";

class DeleteMenuRevisionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: DeleteMenuRevisionRepository.Interface) {}

    async execute(revisionId: string): UseCaseAbstraction.Return {
        return this.repository.execute(revisionId);
    }
}

export const DeleteMenuRevisionUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteMenuRevisionUseCaseImpl,
    dependencies: [DeleteMenuRevisionRepository]
});
