import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { RefreshTokenRotation } from "~/api/domain/types.js";
import { RefreshTokenModelProvider } from "../shared/abstractions.js";
import { RefreshTokenEntryMapper } from "../shared/RefreshTokenEntryMapper.js";
import { ReleaseRefreshTokenRotationRepository as RepositoryAbstraction } from "./abstractions.js";

class ReleaseRefreshTokenRotationRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private modelProvider: RefreshTokenModelProvider.Interface
    ) {}

    async execute(
        tokenHash: string,
        rotation: RefreshTokenRotation
    ): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const revisionId = `${tokenHash}#0001`;
        const current = await this.getEntryById.execute(model.value, revisionId);
        if (current.isFail()) {
            // Gone: there is nothing to hand back.
            if (current.error.code === "Cms/Entry/NotFound") {
                return Result.ok();
            }
            return Result.fail(OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, current.error));
        }

        // Another exchange holds it now, or nobody does: it isn't this exchange's to hand back.
        const token = RefreshTokenEntryMapper.toRefreshToken(current.value);
        if (!token.isRotatedBy(rotation)) {
            return Result.ok();
        }

        const written = await this.updateEntry.execute(model.value, revisionId, {
            values: { status: "active", rotatedAt: null, rotationId: null }
        });
        if (written.isFail()) {
            return Result.fail(OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, written.error));
        }
        return Result.ok();
    }
}

export const ReleaseRefreshTokenRotationRepository = RepositoryAbstraction.createImplementation({
    implementation: ReleaseRefreshTokenRotationRepositoryImpl,
    dependencies: [GetEntryByIdUseCase, UpdateEntryUseCase, RefreshTokenModelProvider]
});
