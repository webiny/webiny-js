import crypto from "node:crypto";
import { createImplementation } from "@webiny/feature/api";
import { Encryption as EncryptionAbstraction } from "./abstractions.js";
import { EncryptionKeyCache } from "./abstractions.js";
import { EncryptionConfig } from "./abstractions.js";

function keyLengthForAlgorithm(algorithm: string): number {
    // Parse key size in bits from algorithm name (e.g. "aes-256-gcm" → 32 bytes).
    const bits = parseInt(algorithm.split("-")[1]);
    const bytes = bits / 8;
    if (!Number.isInteger(bytes)) {
        throw new Error(`Cannot determine key length from algorithm "${algorithm}".`);
    }
    return bytes;
}

export class EncryptionImpl implements EncryptionAbstraction.Interface {
    private readonly keyLength: number = 0;
    private key: Buffer | null = null;

    constructor(
        private readonly config: EncryptionConfig.Interface,
        // Registered in the root container, so the derived key outlives the request. Without it (in
        // tests, for example) the key is derived for every instance.
        private readonly keyCache: EncryptionKeyCache.Interface | undefined
    ) {
        // Checked here and not in `getKey`, so a wrong algorithm fails at once and not on the first value.
        if (config.passphrase) {
            this.keyLength = keyLengthForAlgorithm(config.algorithm);
        }
    }

    async encrypt(value: string): Promise<string> {
        const key = this.getKey();
        if (!key) {
            return value;
        }
        const iv = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv(this.config.algorithm, key, iv);
        const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
        const authTag = (cipher as crypto.CipherGCM).getAuthTag();
        return Buffer.concat([iv, authTag, encrypted]).toString("base64");
    }

    async decrypt(value: string): Promise<string> {
        const key = this.getKey();
        if (!key) {
            return value;
        }
        const data = Buffer.from(value, "base64");
        const iv = data.subarray(0, 12);
        const authTag = data.subarray(12, 28);
        const ciphertext = data.subarray(28);
        const decipher = crypto.createDecipheriv(this.config.algorithm, key, iv);
        (decipher as crypto.DecipherGCM).setAuthTag(authTag);
        return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    }

    // Deriving the key costs tens of milliseconds, so it waits for the first value.
    private getKey(): Buffer | null {
        const { passphrase, salt } = this.config;
        if (!passphrase) {
            return null;
        }
        if (this.key) {
            return this.key;
        }

        // Salt is optional. It ensures two projects using the same passphrase derive different keys,
        // but since passphrases should be unique per project anyway, it's extra insurance rather than a necessity.
        if (this.keyCache) {
            this.key = this.keyCache.getOrDerive(passphrase, salt, this.keyLength);
        } else {
            this.key = crypto.scryptSync(passphrase, salt, this.keyLength);
        }
        return this.key;
    }
}

export const Encryption = createImplementation({
    abstraction: EncryptionAbstraction,
    implementation: EncryptionImpl,
    dependencies: [EncryptionConfig, [EncryptionKeyCache, { optional: true }]]
});
