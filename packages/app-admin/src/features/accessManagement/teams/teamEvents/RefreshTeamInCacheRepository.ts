import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { TeamNotFoundError } from "~/domain/team/errors.js";
import type { Team } from "../../types.js";
import { GetTeamGateway } from "../getTeam/abstractions.js";
import { TeamsListCache } from "../listTeams/abstractions.js";
import { RefreshTeamInCacheRepository as RepositoryAbstraction } from "./abstractions.js";

/**
 * Read back rather than taken from the message, so the team has the same fields as one the admin loads
 * itself. A team the list already has is replaced where it is, so an update does not move its row; a
 * new one is added.
 */
class RefreshTeamInCacheRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: GetTeamGateway.Interface,
        private cache: TeamsListCache.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        let team: Team | null;
        try {
            team = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        if (!team) {
            return Result.fail(new TeamNotFoundError());
        }

        const found = team;
        if (this.cache.getItem(item => item.id === id)) {
            this.cache.updateItems(item => (item.id === id ? found : item));
            return Result.ok();
        }

        this.cache.addItems([found]);
        return Result.ok();
    }
}

export const RefreshTeamInCacheRepository = RepositoryAbstraction.createImplementation({
    implementation: RefreshTeamInCacheRepositoryImpl,
    dependencies: [GetTeamGateway, TeamsListCache]
});
