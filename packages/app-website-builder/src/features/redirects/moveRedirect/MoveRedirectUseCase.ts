import { MoveRedirectUseCase as UseCaseAbstraction } from "./abstractions.js";
import { MoveRedirectRepository } from "./abstractions.js";

class MoveRedirectUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: MoveRedirectRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const MoveRedirectUseCase = UseCaseAbstraction.createImplementation({
    implementation: MoveRedirectUseCaseImpl,
    dependencies: [MoveRedirectRepository]
});
