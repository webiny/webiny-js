import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { Team } from "../../types.js";
import { TeamsListCache } from "../listTeams/abstractions.js";
import { CreateTeamRepository as RepositoryAbstraction } from "./abstractions.js";
import { CreateTeamGateway } from "./abstractions.js";
import { type ICreateTeamData } from "./abstractions.js";

class CreateTeamRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: CreateTeamGateway.Interface,
        private cache: TeamsListCache.Interface
    ) {}

    async execute(data: ICreateTeamData): RepositoryAbstraction.Return {
        let team: Team;
        try {
            team = await this.gateway.execute(data);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.addItems([team]);
        return Result.ok(team);
    }
}

export const CreateTeamRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateTeamRepositoryImpl,
    dependencies: [CreateTeamGateway, TeamsListCache]
});
