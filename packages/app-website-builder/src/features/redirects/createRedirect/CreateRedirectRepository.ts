import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RedirectsListCache } from "~/features/redirects/shared/abstractions.js";
import { CreateRedirectRepository as RepositoryAbstraction } from "./abstractions.js";
import { CreateRedirectGateway } from "./abstractions.js";
import { type CreateRedirectGatewayParams } from "./abstractions.js";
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
            return Result.fail(DomainError.from(error));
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
