import { Result } from "@webiny/feature/api";
import { SigningKey } from "~/api/domain/SigningKey.js";
import type { PublicSigningJwk } from "~/api/domain/types.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { CreateSigningKeyUseCase } from "./createSigningKey/index.js";
import { ListPublicSigningKeysUseCase } from "./listPublicSigningKeys/index.js";
import { ListSigningKeysUseCase } from "./listSigningKeys/index.js";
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
        private listSigningKeys: ListSigningKeysUseCase.Interface,
        private listPublicSigningKeys: ListPublicSigningKeysUseCase.Interface,
        private createSigningKey: CreateSigningKeyUseCase.Interface,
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
        const stored = await this.listPublicSigningKeys.execute();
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

        const stored = await this.listOrCreate();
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
        const parsed = SigningKey.parse(value);
        if (parsed.isFail()) {
            return Result.fail(parsed.error);
        }
        this.cache.setProvidedKey(value, parsed.value);
        return Result.ok(parsed.value);
    }

    private async listOrCreate(): Promise<Result<StoredKeys, SigningKeys.Error>> {
        const stored = await this.listSigningKeys.execute();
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
        const created = SigningKey.generate(Date.now());
        const saved = await this.createSigningKey.execute(created);
        if (saved.isFail()) {
            return Result.fail(saved.error);
        }

        const afterCreate = await this.listSigningKeys.execute();
        if (afterCreate.isFail()) {
            return Result.fail(afterCreate.error);
        }
        if (afterCreate.value.length > 0) {
            return Result.ok({ keys: afterCreate.value, listed: false });
        }
        // Storage that doesn't list a record right after writing it (an eventually consistent index).
        return Result.ok({ keys: [created], listed: false });
    }
}

export const SigningKeysService = SigningKeys.createImplementation({
    implementation: SigningKeysServiceImpl,
    dependencies: [
        ListSigningKeysUseCase,
        ListPublicSigningKeysUseCase,
        CreateSigningKeyUseCase,
        OAuthConfig,
        SigningKeysCache
    ]
});
