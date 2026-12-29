import crypto from "node:crypto";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { EncryptionImpl } from "~/features/encryption/EncryptionService.js";
import { Container } from "@webiny/di";
import { EncryptionKeyCache } from "~/features/encryption/abstractions.js";
import { EncryptionKeyCacheFeature } from "~/features/encryption/EncryptionKeyCacheFeature.js";
import { BuildParams } from "~/features/buildParams/abstractions.js";
import { EncryptionConfig } from "~/features/encryption/abstractions.js";
import { BuildParamsEncryptionConfig } from "~/features/encryption/BuildParamsEncryptionConfig.js";

/**
 * Resolves the default `EncryptionConfig` over the given build params, the way AWS projects get it,
 * so these tests also cover the build param names.
 */
const createConfig = (params: Record<string, string>): EncryptionConfig.Interface => {
    const container = new Container();
    container.registerInstance(BuildParams, {
        get: <T>(key: string) => {
            const value: unknown = params[key] ?? null;
            return value as T | null;
        }
    });
    container.register(BuildParamsEncryptionConfig);
    return container.resolve(EncryptionConfig);
};

const createKeyCache = (): EncryptionKeyCache.Interface => {
    const container = new Container();
    EncryptionKeyCacheFeature.register(container);
    return container.resolve(EncryptionKeyCache);
};

describe("EncryptionService", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should decrypt what it encrypted", async () => {
        const config = createConfig({
            EncryptionPassphrase: "passphrase",
            EncryptionSalt: "salt"
        });
        const encryption = new EncryptionImpl(config, undefined);

        const encrypted = await encryption.encrypt("secret value");
        const decrypted = await encryption.decrypt(encrypted);

        expect(encrypted).not.toEqual("secret value");
        expect(decrypted).toEqual("secret value");
    });

    it("should decrypt values encrypted by another instance with the same build params", async () => {
        // Every request gets its own instance, and they share the derived key through the cache.
        const keyCache = createKeyCache();
        const config = createConfig({
            EncryptionPassphrase: "passphrase",
            EncryptionSalt: "salt"
        });
        const first = new EncryptionImpl(config, keyCache);
        const second = new EncryptionImpl(config, keyCache);

        const encrypted = await first.encrypt("secret value");
        const decrypted = await second.decrypt(encrypted);

        expect(decrypted).toEqual("secret value");
    });

    it("should not decrypt values encrypted with a different salt", async () => {
        const firstConfig = createConfig({
            EncryptionPassphrase: "passphrase",
            EncryptionSalt: "salt"
        });
        const secondConfig = createConfig({
            EncryptionPassphrase: "passphrase",
            EncryptionSalt: "other salt"
        });
        const first = new EncryptionImpl(firstConfig, undefined);
        const second = new EncryptionImpl(secondConfig, undefined);

        const encrypted = await first.encrypt("secret value");
        const decryption = second.decrypt(encrypted);

        await expect(decryption).rejects.toThrow();
    });

    it("should leave values as they are without a passphrase", async () => {
        const config = createConfig({});
        const encryption = new EncryptionImpl(config, undefined);

        const encrypted = await encryption.encrypt("secret value");
        const decrypted = await encryption.decrypt("secret value");

        expect(encrypted).toEqual("secret value");
        expect(decrypted).toEqual("secret value");
    });

    it("should not derive a key when created", () => {
        const scrypt = vi.spyOn(crypto, "scryptSync");
        const config = createConfig({ EncryptionPassphrase: "passphrase" });

        new EncryptionImpl(config, createKeyCache());
        new EncryptionImpl(config, undefined);

        expect(scrypt).not.toHaveBeenCalled();
    });

    it("should derive the key once for several values and instances sharing the cache", async () => {
        const scrypt = vi.spyOn(crypto, "scryptSync");
        const config = createConfig({ EncryptionPassphrase: "passphrase" });
        const keyCache = createKeyCache();
        const first = new EncryptionImpl(config, keyCache);
        const second = new EncryptionImpl(config, keyCache);

        const encrypted = await Promise.all([first.encrypt("one"), first.encrypt("two")]);
        const decrypted = await Promise.all(encrypted.map(value => second.decrypt(value)));

        expect(decrypted).toEqual(["one", "two"]);
        expect(scrypt).toHaveBeenCalledTimes(1);
    });

    it("should derive the key once per instance without the cache", async () => {
        const scrypt = vi.spyOn(crypto, "scryptSync");
        const config = createConfig({ EncryptionPassphrase: "passphrase" });
        const encryption = new EncryptionImpl(config, undefined);

        const encrypted = await encryption.encrypt("secret value");
        await encryption.decrypt(encrypted);

        expect(scrypt).toHaveBeenCalledTimes(1);
    });

    it.each(["aes", "aes-gcm", "aes-100-gcm"])(
        "should fail when created with the algorithm name %s",
        algorithm => {
            const config = createConfig({
                EncryptionPassphrase: "passphrase",
                EncryptionAlgorithm: algorithm
            });

            expect(() => new EncryptionImpl(config, createKeyCache())).toThrow();
        }
    );

    it("should decrypt a value encrypted when the key was still derived in the constructor", async () => {
        const config = createConfig({
            EncryptionPassphrase: "passphrase",
            EncryptionSalt: "salt"
        });
        const encryption = new EncryptionImpl(config, createKeyCache());

        const decrypted = await encryption.decrypt(
            "/+nPdI62GXUnkNUQswgKtW4FOnEYQUel6urSmXU8oTgex5YaJBK1Rg=="
        );

        expect(decrypted).toEqual("secret value");
    });
});
