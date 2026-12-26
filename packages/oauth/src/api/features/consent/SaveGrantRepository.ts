import { Result } from "@webiny/feature/api";
import type { Grant } from "~/api/domain/Grant.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { ApproveClientUseCase } from "~/api/features/clients/approveClient/index.js";
import { CreateGrantUseCase } from "~/api/features/grants/createGrant/index.js";
import { DeleteGrantUseCase } from "~/api/features/grants/deleteGrant/index.js";
import { ListGrantsUseCase } from "~/api/features/grants/listGrants/index.js";
import { DeleteGrantRefreshTokensUseCase } from "~/api/features/refreshTokens/deleteGrantRefreshTokens/index.js";
import { SaveGrantRepository as RepositoryAbstraction } from "./abstractions.js";

// How many expired grants are deleted at once while a new grant is saved.
const CLEANUP_BATCH_SIZE = 10;

class SaveGrantRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private approveClient: ApproveClientUseCase.Interface,
        private createGrant: CreateGrantUseCase.Interface,
        private listGrants: ListGrantsUseCase.Interface,
        private deleteGrant: DeleteGrantUseCase.Interface,
        private deleteGrantRefreshTokens: DeleteGrantRefreshTokensUseCase.Interface
    ) {}

    async save(grant: Grant, client: OAuthClient) {
        const approved = await this.approveClient.execute(client);
        if (approved.isFail()) {
            return Result.fail(approved.error);
        }

        const saved = await this.createGrant.execute(grant);
        if (saved.isFail()) {
            return Result.fail(saved.error);
        }

        const existing = await this.listGrants.execute({
            identityId: grant.identity.id,
            includeExpired: true
        });
        if (existing.isFail()) {
            return Result.ok();
        }

        const now = Date.now();
        const expired = existing.value.filter(old => old.hasExpired(now));
        for (let start = 0; start < expired.length; start += CLEANUP_BATCH_SIZE) {
            const batch = expired.slice(start, start + CLEANUP_BATCH_SIZE);
            const deletions = batch.map(async old => {
                await this.deleteGrantRefreshTokens.execute(old.id);
                await this.deleteGrant.execute(old.id);
            });
            await Promise.all(deletions);
        }

        return Result.ok();
    }
}

export const SaveGrantRepository = RepositoryAbstraction.createImplementation({
    implementation: SaveGrantRepositoryImpl,
    dependencies: [
        ApproveClientUseCase,
        CreateGrantUseCase,
        ListGrantsUseCase,
        DeleteGrantUseCase,
        DeleteGrantRefreshTokensUseCase
    ]
});
