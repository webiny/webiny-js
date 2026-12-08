import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { TeamsListCache } from "../listTeams/abstractions.js";
import { DeleteTeamRepository as RepositoryAbstraction } from "./abstractions.js";
import { DeleteTeamGateway } from "./abstractions.js";

class DeleteTeamRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: DeleteTeamGateway.Interface,
        private cache: TeamsListCache.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.removeItems(item => item.id === id);
        return Result.ok();
    }
}

export const DeleteTeamRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteTeamRepositoryImpl,
    dependencies: [DeleteTeamGateway, TeamsListCache]
});
