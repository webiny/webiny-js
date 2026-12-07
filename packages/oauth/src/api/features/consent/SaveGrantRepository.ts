import { Result } from "@webiny/feature/api";
import type { Grant } from "~/api/domain/Grant.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { ClientRepository } from "~/api/features/clients/abstractions.js";
import { GrantRepository } from "~/api/features/grants/abstractions.js";
import { RefreshTokenRepository } from "~/api/features/refreshTokens/abstractions.js";
import { SaveGrantRepository as RepositoryAbstraction } from "./abstractions.js";

// How many expired grants are deleted at once while a new grant is saved.
const CLEANUP_BATCH_SIZE = 10;

class SaveGrantRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private grants: GrantRepository.Interface,
        private refreshTokens: RefreshTokenRepository.Interface,
        private clients: ClientRepository.Interface
    ) {}

    async save(grant: Grant, client: OAuthClient) {
        const approved = await this.clients.approve(client);
        if (approved.isFail()) {
            return Result.fail(approved.error);
        }

        const saved = await this.grants.create(grant);
        if (saved.isFail()) {
            return Result.fail(saved.error);
        }

        const existing = await this.grants.list({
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
                await this.refreshTokens.deleteByGrant(old.id);
                await this.grants.delete(old.id);
            });
            await Promise.all(deletions);
        }

        return Result.ok();
    }
}

export const SaveGrantRepository = RepositoryAbstraction.createImplementation({
    implementation: SaveGrantRepositoryImpl,
    dependencies: [GrantRepository, RefreshTokenRepository, ClientRepository]
});
