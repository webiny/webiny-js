import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RedirectsListCache } from "~/features/redirects/shared/abstractions.js";
import {
    UpdateRedirectRepository as RepositoryAbstraction,
    UpdateRedirectGateway,
    type UpdateRedirectParams
} from "./abstractions.js";
import type { Redirect } from "~/domain/Redirect/Redirect.js";
import { RedirectNotFoundError } from "~/domain/Redirect/errors.js";

class UpdateRedirectRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: UpdateRedirectGateway.Interface,
        private cache: RedirectsListCache.Interface
    ) {}

    async execute(params: UpdateRedirectParams): RepositoryAbstraction.Return {
        let updated: Redirect | null;
        try {
            updated = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        if (!updated) {
            return Result.fail(new RedirectNotFoundError(params.id));
        }

        const redirect = updated;
        runInAction(() => {
            this.cache.updateItems(existing => {
                if (existing.id === params.id) {
                    return redirect;
                }
                return existing;
            });
        });

        return Result.ok(redirect);
    }
}

export const UpdateRedirectRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateRedirectRepositoryImpl,
    dependencies: [UpdateRedirectGateway, RedirectsListCache]
});
