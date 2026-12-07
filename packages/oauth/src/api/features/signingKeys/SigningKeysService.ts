import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { SIGNING_KEY_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { generateSigningKey } from "~/api/domain/signingKey/generateSigningKey.js";
import { parseSigningKey } from "~/api/domain/signingKey/parseSigningKey.js";
import type { PublicSigningJwk } from "~/api/domain/types.js";
import type { SigningKey } from "~/api/domain/types.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { SigningKeyRepository } from "./abstractions.js";
import { SigningKeys } from "./abstractions.js";
import { SigningKeysCache } from "./abstractions.js";

interface StoredKeys {
    // Never empty: the current key first.
    keys: SigningKey[];
    /*
     * Whether storage listed them. Keys this call just created may not be listed by every instance
     * yet, so they are not cached: the next call reads again and settles on the oldest.
     */
    listed: boolean;
}

class SigningKeysServiceImpl implements SigningKeys.Interface {
    constructor(
        private tenantScopes: TenantScopes.Interface,
        private config: OAuthConfig.Interface,
        private cache: SigningKeysCache.Interface
    ) {}

    async getCurrent(): Promise<Result<SigningKey, SigningKeys.Error>> {
        const keys = await this.listKeys();
        if (keys.isFail()) {
            return Result.fail(keys.error);
        }
        return Result.ok(keys.value[0]);
    }

    async listPublic(): Promise<Result<PublicSigningJwk[], SigningKeys.Error>> {
        if (this.config.signingKey) {
            const provided = this.getProvidedKey(this.config.signingKey);
            if (provided.isFail()) {
                return Result.fail(provided.error);
            }
            return Result.ok([provided.value.publicJwk]);
        }

        const cached = this.cache.getPublicKeys();
        if (cached) {
            return Result.ok(cached);
        }

        // The public halves only: the JWKS has no use for the private keys.
        const stored = await this.inRoot(repository => repository.listPublic());
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }
        if (stored.value.length > 0) {
            this.cache.setPublicKeys(stored.value);
            return Result.ok(stored.value);
        }

        // First use: there is no key to publish until one is created.
        const keys = await this.listKeys();
        if (keys.isFail()) {
            return Result.fail(keys.error);
        }
        return Result.ok(keys.value.map(key => key.publicJwk));
    }

    // Never empty: the current key first.
    private async listKeys(): Promise<Result<SigningKey[], SigningKeys.Error>> {
        if (this.config.signingKey) {
            const provided = this.getProvidedKey(this.config.signingKey);
            if (provided.isFail()) {
                return Result.fail(provided.error);
            }
            return Result.ok([provided.value]);
        }

        const cached = this.cache.getKeys();
        if (cached) {
            return Result.ok(cached);
        }

        const stored = await this.inRoot(repository => this.listOrCreate(repository));
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }
        if (stored.value.listed) {
            this.cache.setKeys(stored.value.keys);
        }
        return Result.ok(stored.value.keys);
    }

    /*
     * Importing the key (and deriving its public JWK) is paid once per process, not on every token
     * signed or checked. A key that fails to parse isn't kept: every call reports it.
     */
    private getProvidedKey(value: string): Result<SigningKey, SigningKeys.Error> {
        const cached = this.cache.getProvidedKey(value);
        if (cached) {
            return Result.ok(cached);
        }
        const parsed = parseSigningKey(value);
        if (parsed.isFail()) {
            return Result.fail(parsed.error);
        }
        this.cache.setProvidedKey(value, parsed.value);
        return Result.ok(parsed.value);
    }

    private async listOrCreate(
        repository: SigningKeyRepository.Interface
    ): Promise<Result<StoredKeys, SigningKeys.Error>> {
        const stored = await repository.list();
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }
        if (stored.value.length > 0) {
            return Result.ok({ keys: stored.value, listed: true });
        }

        /*
         * First use. Another instance may be creating its own key right now. Listing again after
         * the write picks the oldest, so both settle on the same one, and both keys stay published.
         */
        const created = generateSigningKey(Date.now());
        const saved = await repository.create(created);
        if (saved.isFail()) {
            return Result.fail(saved.error);
        }

        const afterCreate = await repository.list();
        if (afterCreate.isFail()) {
            return Result.fail(afterCreate.error);
        }
        if (afterCreate.value.length > 0) {
            return Result.ok({ keys: afterCreate.value, listed: false });
        }
        // Storage that doesn't list a record right after writing it (an eventually consistent index).
        return Result.ok({ keys: [created], listed: false });
    }

    /*
     * Every tenant signs with the root tenant's keys, so they are read and written in root's scope.
     * Entering root's scope can itself throw (its storage, its record), which is reported like any
     * other persistence failure.
     */
    private async inRoot<T>(
        cb: (repository: SigningKeyRepository.Interface) => Promise<Result<T, SigningKeys.Error>>
    ): Promise<Result<T, SigningKeys.Error>> {
        try {
            return await this.tenantScopes.withRootTenant(scope => {
                return cb(scope.resolve(SigningKeyRepository));
            });
        } catch (error) {
            const reason = error instanceof Error ? error : { message: String(error) };
            return Result.fail(new OAuthPersistenceError(SIGNING_KEY_MODEL_ID, reason));
        }
    }
}

export const SigningKeysService = SigningKeys.createImplementation({
    implementation: SigningKeysServiceImpl,
    dependencies: [TenantScopes, OAuthConfig, SigningKeysCache]
});
