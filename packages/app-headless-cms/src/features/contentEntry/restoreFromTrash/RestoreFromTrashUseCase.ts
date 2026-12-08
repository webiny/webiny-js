import { RestoreFromTrashUseCase as UseCaseAbstraction } from "./abstractions.js";
import { RestoreFromTrashRepository } from "./abstractions.js";

class RestoreFromTrashUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: RestoreFromTrashRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const RestoreFromTrashUseCase = UseCaseAbstraction.createImplementation({
    implementation: RestoreFromTrashUseCaseImpl,
    dependencies: [RestoreFromTrashRepository]
});
