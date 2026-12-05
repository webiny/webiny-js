import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { Team } from "../../types.js";
import { TeamsListCache } from "../listTeams/abstractions.js";
import {
    CreateTeamRepository as RepositoryAbstraction,
    CreateTeamGateway,
    type ICreateTeamData
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
        }

        this.cache.addItems([team]);
        return Result.ok(team);
    }
}

export const CreateTeamRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateTeamRepositoryImpl,
    dependencies: [CreateTeamGateway, TeamsListCache]
});
