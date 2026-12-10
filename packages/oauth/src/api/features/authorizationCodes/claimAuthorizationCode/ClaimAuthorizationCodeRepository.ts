import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { AUTHORIZATION_CODE_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationCode } from "~/api/domain/AuthorizationCode.js";
import type { AuthorizationCodeRedemption } from "~/api/domain/types.js";
import { AuthorizationCodeModelProvider } from "../shared/abstractions.js";
import { AuthorizationCodeEntryMapper } from "../shared/AuthorizationCodeEntryMapper.js";
import { ClaimAuthorizationCodeRepository as RepositoryAbstraction } from "./abstractions.js";

class ClaimAuthorizationCodeRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private modelProvider: AuthorizationCodeModelProvider.Interface
    ) {}

    async execute(
        codeHash: string,
        redemption: AuthorizationCodeRedemption
    ): Promise<Result<boolean, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const before = await this.read(model.value, codeHash);
        if (before.isFail()) {
            return Result.fail(before.error);
        }
        if (!before.value || before.value.wasRedeemed()) {
            return Result.ok(false);
        }

        const written = await this.updateEntry.execute(model.value, `${codeHash}#0001`, {
            values: { usedAt: redemption.at, redemptionId: redemption.id }
        });
        if (written.isFail()) {
            return Result.fail(
                OAuthPersistenceError.from(AUTHORIZATION_CODE_MODEL_ID, written.error)
            );
        }

        // Another request that wrote after this one redeemed the code.
        const after = await this.read(model.value, codeHash);
        if (after.isFail()) {
            return Result.fail(after.error);
        }
        return Result.ok(after.value?.isRedeemedBy(redemption) ?? false);
    }

    // The code, or `null` when it doesn't exist or has expired.
    private async read(
        model: CmsModel,
        codeHash: string
    ): Promise<Result<AuthorizationCode | null, OAuthPersistenceError>> {
        const result = await this.getEntryById.execute(model, `${codeHash}#0001`);
        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.ok(null);
            }
            return Result.fail(
                OAuthPersistenceError.from(AUTHORIZATION_CODE_MODEL_ID, result.error)
            );
        }

        const code = AuthorizationCodeEntryMapper.toAuthorizationCode(result.value);
        if (code.hasExpired(Date.now())) {
            return Result.ok(null);
        }
        return Result.ok(code);
    }
}

export const ClaimAuthorizationCodeRepository = RepositoryAbstraction.createImplementation({
    implementation: ClaimAuthorizationCodeRepositoryImpl,
    dependencies: [GetEntryByIdUseCase, UpdateEntryUseCase, AuthorizationCodeModelProvider]
});
