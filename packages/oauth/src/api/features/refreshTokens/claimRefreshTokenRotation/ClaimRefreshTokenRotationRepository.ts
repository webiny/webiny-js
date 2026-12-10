import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { RefreshToken } from "~/api/domain/RefreshToken.js";
import type { RefreshTokenRotation } from "~/api/domain/types.js";
import { RefreshTokenModelProvider } from "../shared/abstractions.js";
import { RefreshTokenEntryMapper } from "../shared/RefreshTokenEntryMapper.js";
import { ClaimRefreshTokenRotationRepository as RepositoryAbstraction } from "./abstractions.js";

class ClaimRefreshTokenRotationRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private modelProvider: RefreshTokenModelProvider.Interface
    ) {}

    async execute(
        tokenHash: string,
        rotation: RefreshTokenRotation
    ): Promise<Result<boolean, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const before = await this.read(model.value, tokenHash);
        if (before.isFail()) {
            return Result.fail(before.error);
        }
        if (!before.value || before.value.isRotated()) {
            return Result.ok(false);
        }

        const written = await this.updateEntry.execute(model.value, `${tokenHash}#0001`, {
            values: { status: "rotated", rotatedAt: rotation.at, rotationId: rotation.id }
        });
        if (written.isFail()) {
            return Result.fail(OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, written.error));
        }

        // Another exchange that wrote after this one owns the rotation.
        const after = await this.read(model.value, tokenHash);
        if (after.isFail()) {
            return Result.fail(after.error);
        }
        return Result.ok(after.value?.isRotatedBy(rotation) ?? false);
    }

    // The token, or `null` when it doesn't exist or has expired.
    private async read(
        model: CmsModel,
        tokenHash: string
    ): Promise<Result<RefreshToken | null, OAuthPersistenceError>> {
        const result = await this.getEntryById.execute(model, `${tokenHash}#0001`);
        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.ok(null);
            }
            return Result.fail(OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, result.error));
        }

        const token = RefreshTokenEntryMapper.toRefreshToken(result.value);
        if (token.hasExpired(Date.now())) {
            return Result.ok(null);
        }
        return Result.ok(token);
    }
}

export const ClaimRefreshTokenRotationRepository = RepositoryAbstraction.createImplementation({
    implementation: ClaimRefreshTokenRotationRepositoryImpl,
    dependencies: [GetEntryByIdUseCase, UpdateEntryUseCase, RefreshTokenModelProvider]
});
