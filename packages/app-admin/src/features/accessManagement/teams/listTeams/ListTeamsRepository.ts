import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListTeamsRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListTeamsGateway } from "./abstractions.js";
import { TeamsListCache } from "./abstractions.js";
import { type IListTeamsGatewayResult } from "./abstractions.js";

class ListTeamsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: ListTeamsGateway.Interface,
        private cache: TeamsListCache.Interface
    ) {}

    async execute(): RepositoryAbstraction.Return {
        let result: IListTeamsGatewayResult;
        try {
            result = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.setItems(result.data);
        return Result.ok(result);
    }
}

export const ListTeamsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListTeamsRepositoryImpl,
    dependencies: [ListTeamsGateway, TeamsListCache]
});
