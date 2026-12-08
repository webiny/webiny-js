import { Result } from "@webiny/feature/admin";
import { RedirectDtoMapper } from "~/domain/Redirect/RedirectDto.js";
import { RedirectNotFoundError } from "~/domain/Redirect/errors.js";
import { RedirectsListCache } from "~/features/redirects/shared/abstractions.js";
import { GetRedirectRepository as RepositoryAbstraction } from "./abstractions.js";
import { type GetRedirectParams } from "./abstractions.js";

class GetRedirectRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private cache: RedirectsListCache.Interface) {}

    execute(params: GetRedirectParams): RepositoryAbstraction.Return {
        const redirect = this.cache.getItem(item => item.id === params.id);
        if (!redirect) {
            return Result.fail(new RedirectNotFoundError(params.id));
        }
        return Result.ok(RedirectDtoMapper.toDTO(redirect));
    }
}

export const GetRedirectRepository = RepositoryAbstraction.createImplementation({
    implementation: GetRedirectRepositoryImpl,
    dependencies: [RedirectsListCache]
});
