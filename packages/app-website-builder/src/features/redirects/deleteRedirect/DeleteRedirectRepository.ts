import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RedirectsListCache } from "~/features/redirects/shared/abstractions.js";
import { DeleteRedirectRepository as RepositoryAbstraction } from "./abstractions.js";
import { DeleteRedirectGateway } from "./abstractions.js";
import { type DeleteRedirectParams } from "./abstractions.js";

class DeleteRedirectRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: DeleteRedirectGateway.Interface,
        private cache: RedirectsListCache.Interface
    ) {}

    async execute(params: DeleteRedirectParams): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        runInAction(() => {
            this.cache.removeItems(r => r.id === params.id);
        });

        return Result.ok();
    }
}

export const DeleteRedirectRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteRedirectRepositoryImpl,
    dependencies: [DeleteRedirectGateway, RedirectsListCache]
});
