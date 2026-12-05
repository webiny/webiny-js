import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { TeamsListCache } from "../listTeams/abstractions.js";
import {
    DeleteTeamRepository as RepositoryAbstraction,
    DeleteTeamGateway
} from "./abstractions.js";

class DeleteTeamRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: DeleteTeamGateway.Interface,
        private cache: TeamsListCache.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        this.cache.removeItems(item => item.id === id);
        return Result.ok();
    }
}

export const DeleteTeamRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteTeamRepositoryImpl,
    dependencies: [DeleteTeamGateway, TeamsListCache]
});
