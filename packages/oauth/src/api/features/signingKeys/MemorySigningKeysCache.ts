import { SIGNING_KEYS_MAX_AGE } from "~/api/domain/constants.js";
import type { PublicSigningJwk } from "~/api/domain/types.js";
import type { SigningKey } from "~/api/domain/SigningKey.js";
import type { SigningKeysCache } from "./abstractions.js";

interface Entry<T> {
    value: T;
    expiresAt: number;
}

const TTL = SIGNING_KEYS_MAX_AGE * 1000;

/**
 * In memory, so one instance has to outlive the request containers: `OAuthFeature` registers the
 * same instance in every one of them (`registerInstance`).
 */
export class MemorySigningKeysCache implements SigningKeysCache.Interface {
    private keys: Entry<SigningKey[]> | null = null;
    private publicKeys: Entry<PublicSigningJwk[]> | null = null;
    private providedKey: { value: string; key: SigningKey } | null = null;

    public getKeys(): SigningKey[] | null {
        return this.read(this.keys);
    }

    public getPublicKeys(): PublicSigningJwk[] | null {
        const keys = this.getKeys();
        if (keys) {
            return keys.map(key => key.publicJwk);
        }
        return this.read(this.publicKeys);
    }

    public setKeys(keys: SigningKey[]): void {
        this.keys = { value: keys, expiresAt: Date.now() + TTL };
    }

    public setPublicKeys(keys: PublicSigningJwk[]): void {
        this.publicKeys = { value: keys, expiresAt: Date.now() + TTL };
    }

    public getProvidedKey(value: string): SigningKey | null {
        if (this.providedKey?.value !== value) {
            return null;
        }
        return this.providedKey.key;
    }

    public setProvidedKey(value: string, key: SigningKey): void {
        this.providedKey = { value, key };
    }

    private read<T>(entry: Entry<T> | null): T | null {
        if (!entry || entry.expiresAt <= Date.now()) {
            return null;
        }
        return entry.value;
    }
}
