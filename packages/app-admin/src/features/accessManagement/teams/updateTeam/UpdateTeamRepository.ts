import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { Team } from "../../types.js";
import { TeamsListCache } from "../listTeams/abstractions.js";
import { UpdateTeamRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdateTeamGateway } from "./abstractions.js";
import { type IUpdateTeamData } from "./abstractions.js";

class UpdateTeamRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: UpdateTeamGateway.Interface,
        private cache: TeamsListCache.Interface
    ) {}

    async execute(id: string, data: IUpdateTeamData): RepositoryAbstraction.Return {
        let team: Team;
        try {
            team = await this.gateway.execute(id, data);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.updateItems(item => (item.id === team.id ? team : item));
        return Result.ok(team);
    }
}

export const UpdateTeamRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateTeamRepositoryImpl,
    dependencies: [UpdateTeamGateway, TeamsListCache]
});
