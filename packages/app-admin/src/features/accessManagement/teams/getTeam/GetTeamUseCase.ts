import { GetTeamUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetTeamRepository } from "./abstractions.js";

class GetTeamUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetTeamRepository.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        return this.repository.execute(id);
    }
}

export const GetTeamUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetTeamUseCaseImpl,
    dependencies: [GetTeamRepository]
});
