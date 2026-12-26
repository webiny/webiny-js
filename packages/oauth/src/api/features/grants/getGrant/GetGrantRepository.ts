import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { GRANT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import { GrantModelProvider } from "../shared/abstractions.js";
import { GrantEntryMapper } from "../shared/GrantEntryMapper.js";
import { GetGrantRepository as RepositoryAbstraction } from "./abstractions.js";

class GetGrantRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private modelProvider: GrantModelProvider.Interface
    ) {}

    async execute(id: string): Promise<Result<Grant | null, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Every OAuth record has one revision.
        const result = await this.getEntryById.execute(model.value, `${id}#0001`);
        if (result.isFail()) {
            // A grant that doesn't exist is an ordinary answer for a presented token.
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.ok(null);
            }
            return Result.fail(OAuthPersistenceError.from(GRANT_MODEL_ID, result.error));
        }

        // Storage may not have deleted an expired grant yet.
        const grant = GrantEntryMapper.toGrant(result.value);
        if (grant.hasExpired(Date.now())) {
            return Result.ok(null);
        }
        return Result.ok(grant);
    }
}

export const GetGrantRepository = RepositoryAbstraction.createImplementation({
    implementation: GetGrantRepositoryImpl,
    dependencies: [GetEntryByIdUseCase, GrantModelProvider]
});
