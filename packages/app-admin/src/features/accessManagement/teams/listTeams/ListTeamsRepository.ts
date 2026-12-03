import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ListTeamsRepository as RepositoryAbstraction,
    ListTeamsGateway,
    TeamsListCache,
    type IListTeamsGatewayResult
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
        }

        this.cache.setItems(result.data);
        return Result.ok(result);
    }
}

export const ListTeamsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListTeamsRepositoryImpl,
    dependencies: [ListTeamsGateway, TeamsListCache]
});
