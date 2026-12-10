import { GetRedirectUseCase as UseCaseAbstraction, GetRedirectRepository } from "./abstractions.js";

class GetRedirectUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetRedirectRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const GetRedirectUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetRedirectUseCaseImpl,
    dependencies: [GetRedirectRepository]
});
