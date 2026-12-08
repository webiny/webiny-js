import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RedirectsListCache } from "~/features/redirects/shared/abstractions.js";
import { MoveRedirectRepository as RepositoryAbstraction } from "./abstractions.js";
import { MoveRedirectGateway } from "./abstractions.js";
import { type MoveRedirectParams } from "./abstractions.js";

class MoveRedirectRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: MoveRedirectGateway.Interface,
        private cache: RedirectsListCache.Interface
    ) {}

    async execute(params: MoveRedirectParams): RepositoryAbstraction.Return {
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

export const MoveRedirectRepository = RepositoryAbstraction.createImplementation({
    implementation: MoveRedirectRepositoryImpl,
    dependencies: [MoveRedirectGateway, RedirectsListCache]
});
