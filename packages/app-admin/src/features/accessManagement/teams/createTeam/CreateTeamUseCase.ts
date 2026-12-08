import type { Team } from "../../types.js";
import { CreateTeamUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateTeamRepository } from "./abstractions.js";
import { type ICreateTeamData } from "./abstractions.js";

class CreateTeamUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CreateTeamRepository.Interface) {}

    async execute(data: ICreateTeamData): Promise<Team> {
        return this.repository.execute(data);
    }
}

export const CreateTeamUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateTeamUseCaseImpl,
    dependencies: [CreateTeamRepository]
});
