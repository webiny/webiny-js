import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ListRedirectsRepository as RepositoryAbstraction,
    ListRedirectsGateway,
    type ListRedirectsGatewayParams,
    type ListRedirectsGatewayResult
} from "./abstractions.js";
import { RedirectsListCache } from "~/features/redirects/shared/abstractions.js";

class ListRedirectsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: ListRedirectsGateway.Interface,
        private cache: RedirectsListCache.Interface
    ) {}

    async execute(params: ListRedirectsGatewayParams): RepositoryAbstraction.Return {
        let result: ListRedirectsGatewayResult;
        try {
            result = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        this.cache.addItems(result.data);
        return Result.ok(result);
    }
}

export const ListRedirectsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListRedirectsRepositoryImpl,
    dependencies: [ListRedirectsGateway, RedirectsListCache]
});
