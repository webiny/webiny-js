import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Encryption } from "@webiny/api-core/features/encryption/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { EncryptionConfig } from "@webiny/api-core/features/encryption/index.js";
import { SIGNING_KEYS_MAX_AGE } from "~/api/domain/constants.js";
import { SIGNING_KEY_MODEL_ID } from "~/api/domain/constants.js";
import { SigningKey } from "~/api/domain/SigningKey.js";
import { OAuthConfig } from "~/api/domain/OAuthConfig.js";
import { OAuthConfig as OAuthConfigAbstraction } from "~/api/features/config/abstractions.js";
import { CreateSigningKeyUseCase } from "~/api/features/signingKeys/createSigningKey/index.js";
import { ListSigningKeysUseCase } from "~/api/features/signingKeys/listSigningKeys/index.js";
import { SigningKeys } from "~/api/features/signingKeys/abstractions.js";
import { MemorySigningKeysCache } from "~/api/features/signingKeys/MemorySigningKeysCache.js";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";

const withPassphrase = createOAuthTestHandler.bind(null, {
    setup: container => {
        container.registerInstance(EncryptionConfig, {
            passphrase: "oauth-test-passphrase",
            salt: "oauth-test-salt",
            algorithm: "aes-256-gcm"
        });
    }
});

const withEnvKey = (signingKey: string) => {
    return createOAuthTestHandler({
        setup: container => {
            container.registerInstance(OAuthConfigAbstraction, OAuthConfig.create({ signingKey }));
        }
    });
};

const createPem = (): string => {
    const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
    const pem = privateKey.export({ format: "pem", type: "pkcs8" });
    return pem.toString();
};

// Encrypts by tagging, and fails the test's call if anything decrypts.
const withoutDecrypt = createOAuthTestHandler.bind(null, {
    setup: container => {
        container.registerInstance(Encryption, {
            encrypt: async (value: string) => `encrypted:${value}`,
            decrypt: async () => {
                throw new Error("Nothing should decrypt here.");
            }
        });
    }
});

describe("OAuth signing keys", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("creates an ES256 key on first use and keeps using it", async () => {
        const handler = withPassphrase();
        const container = await handler.getRootContainer();
        const signingKeys = container.resolve(SigningKeys);

        const first = await signingKeys.getCurrent();
        const second = await signingKeys.getCurrent();
        expect(first.isOk()).toBe(true);
        expect(second.value.kid).toBe(first.value.kid);

        const published = await signingKeys.listPublic();
        expect(published.value).toEqual([
            {
                kty: "EC",
                crv: "P-256",
                x: first.value.publicJwk.x,
                y: first.value.publicJwk.y,
                kid: first.value.kid,
                alg: "ES256",
                use: "sig"
            }
        ]);

        const stored = await container.resolve(ListSigningKeysUseCase).execute();
        expect(stored.value).toHaveLength(1);
    });

    it("stores the private key encrypted", async () => {
        const handler = withPassphrase();
        const container = await handler.getRootContainer();
        const current = await container.resolve(SigningKeys).getCurrent();
        const { kid, privateJwk } = current.value;

        const model = await container.resolve(GetModelUseCase).execute(SIGNING_KEY_MODEL_ID);
        const entry = await container
            .resolve(GetEntryByIdUseCase)
            .execute(model.value!, `${kid}#0001`);
        const stored = entry.value.values as { privateKey: string; publicJwk: object };

        expect(stored.privateKey).not.toContain(privateJwk.d);
        expect(() => JSON.parse(stored.privateKey)).toThrow();
        expect(JSON.stringify(stored.publicJwk)).not.toContain(privateJwk.d);

        const decrypted = await container.resolve(Encryption).decrypt(stored.privateKey);
        expect(JSON.parse(decrypted)).toEqual(privateJwk);
    });

    it("publishes every stored key and signs with the oldest", async () => {
        const handler = withPassphrase();
        const container = await handler.getRootContainer();

        // Two API instances that started at once, each storing a key.
        const older = SigningKey.generate(1000);
        const newer = SigningKey.generate(2000);
        const createKey = container.resolve(CreateSigningKeyUseCase);
        await createKey.execute(newer);
        await createKey.execute(older);

        const signingKeys = container.resolve(SigningKeys);
        expect((await signingKeys.getCurrent()).value.kid).toBe(older.kid);

        const published = await signingKeys.listPublic();
        expect(published.value.map(key => key.kid)).toEqual([older.kid, newer.kid]);
    });

    it("uses the key from WEBINY_OAUTH_SIGNING_KEY instead of a stored one", async () => {
        const pem = createPem();
        const handler = withEnvKey(pem);
        const container = await handler.getRootContainer();
        const signingKeys = container.resolve(SigningKeys);

        const current = await signingKeys.getCurrent();
        const expected = crypto.createPrivateKey(pem).export({ format: "jwk" });
        expect(current.value.privateJwk.d).toBe(expected.d);

        const published = await signingKeys.listPublic();
        expect(published.value).toHaveLength(1);
        expect(published.value[0].kid).toBe(current.value.kid);

        // Nothing is generated or stored while the variable is set.
        const stored = await container.resolve(ListSigningKeysUseCase).execute();
        expect(stored.value).toEqual([]);
    });

    it("accepts the key as a JWK too, and refuses a key that isn't EC P-256", async () => {
        const jwk = crypto.createPrivateKey(createPem()).export({ format: "jwk" });
        const fromJwk = withEnvKey(JSON.stringify(jwk));
        const jwkContainer = await fromJwk.getRootContainer();
        const current = await jwkContainer.resolve(SigningKeys).getCurrent();
        expect(current.value.privateJwk.d).toBe(jwk.d);

        const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
        const rsaPem = privateKey.export({ format: "pem", type: "pkcs8" }).toString();
        const fromRsa = withEnvKey(rsaPem);
        const rsaContainer = await fromRsa.getRootContainer();
        const refused = await rsaContainer.resolve(SigningKeys).getCurrent();
        expect(refused.isFail()).toBe(true);
        expect(refused.error.code).toBe("OAuth/SigningKey/Invalid");
    });

    it("keeps the stored keys for the process instead of reading them on every call", async () => {
        const handler = withPassphrase();
        const container = await handler.getRootContainer();
        const signingKeys = container.resolve(SigningKeys);

        // The first call creates the key; the second lists it from storage and keeps it.
        const current = await signingKeys.getCurrent();
        await signingKeys.getCurrent();
        expect(handler.signingKeysCache.getKeys()?.map(key => key.kid)).toEqual([
            current.value.kid
        ]);

        // A key stored by another instance is not seen until the kept set goes stale.
        const another = SigningKey.generate(Date.now() + 1);
        await container.resolve(CreateSigningKeyUseCase).execute(another);
        const fromCache = await signingKeys.listPublic();
        expect(fromCache.value.map(key => key.kid)).toEqual([current.value.kid]);

        // A later request of the same process uses the same keys.
        const later = await handler.getRootContainer();
        expect((await later.resolve(SigningKeys).getCurrent()).value.kid).toBe(current.value.kid);
    });

    it("publishes the stored keys without decrypting a private key", async () => {
        const handler = withoutDecrypt();
        const container = await handler.getRootContainer();
        const key = SigningKey.generate(1000);
        await container.resolve(CreateSigningKeyUseCase).execute(key);

        const published = await container.resolve(SigningKeys).listPublic();
        expect(published.isOk()).toBe(true);
        expect(published.value).toEqual([key.publicJwk]);

        // Signing does need the private key.
        const current = await container.resolve(SigningKeys).getCurrent();
        expect(current.isFail()).toBe(true);
        expect(current.error.code).toBe("OAuth/Record/PersistenceError");
    });

    it("stores the key in the root tenant when a sub-tenant's request needs it first", async () => {
        const handler = withPassphrase();

        const fromAcme = await handler.withTenant("acme", async scope => {
            const current = await scope.resolve(SigningKeys).getCurrent();
            const kid = current.value.kid;
            // Acme's own CMS has no key.
            const model = await scope.resolve(GetModelUseCase).execute(SIGNING_KEY_MODEL_ID);
            const inAcme = await scope
                .resolve(GetEntryByIdUseCase)
                .execute(model.value!, `${kid}#0001`);
            return { kid, inAcme: inAcme.isOk() };
        });
        expect(fromAcme.inAcme).toBe(false);

        const root = await handler.getRootContainer();
        const inRoot = await root.resolve(ListSigningKeysUseCase).execute();
        expect(inRoot.value.map(key => key.kid)).toEqual([fromAcme.kid]);
    });

    it("lets the kept keys go stale after the JWKS max-age", () => {
        const cache = new MemorySigningKeysCache();
        const key = SigningKey.generate(1000);
        const now = Date.now();
        const clock = vi.spyOn(Date, "now").mockReturnValue(now);

        cache.setKeys([key]);
        expect(cache.getPublicKeys()).toEqual([key.publicJwk]);

        clock.mockReturnValue(now + SIGNING_KEYS_MAX_AGE * 1000 - 1);
        expect(cache.getKeys()).toEqual([key]);

        clock.mockReturnValue(now + SIGNING_KEYS_MAX_AGE * 1000);
        expect(cache.getKeys()).toBe(null);
        expect(cache.getPublicKeys()).toBe(null);
    });
});
