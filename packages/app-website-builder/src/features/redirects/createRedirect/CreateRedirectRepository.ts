import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RedirectsListCache } from "~/features/redirects/shared/abstractions.js";
import {
    CreateRedirectRepository as RepositoryAbstraction,
    CreateRedirectGateway,
    type CreateRedirectGatewayParams
} from "./abstractions.js";
import type { Redirect } from "~/domain/Redirect/Redirect.js";

class CreateRedirectRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: CreateRedirectGateway.Interface,
        private cache: RedirectsListCache.Interface
    ) {}

    async execute(params: CreateRedirectGatewayParams): RepositoryAbstraction.Return {
        let redirect: Redirect;
        try {
            redirect = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        runInAction(() => {
            this.cache.addItems([redirect]);
        });

        return Result.ok(redirect);
    }
}

export const CreateRedirectRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateRedirectRepositoryImpl,
    dependencies: [CreateRedirectGateway, RedirectsListCache]
});
