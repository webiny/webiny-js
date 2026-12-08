import { MovePageUseCase as UseCaseAbstraction } from "./abstractions.js";
import { MovePageRepository } from "./abstractions.js";

class MovePageUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: MovePageRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params.id, params.folderId);
    }
}

export const MovePageUseCase = UseCaseAbstraction.createImplementation({
    implementation: MovePageUseCaseImpl,
    dependencies: [MovePageRepository]
});
