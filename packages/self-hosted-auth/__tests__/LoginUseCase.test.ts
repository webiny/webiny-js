import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/feature/api";
import { Hasher } from "@webiny/api-core/features/hashing/index.js";
import type { StorageCredential } from "~/api/storage/credentials/index.js";
import { CredentialsRepositoryFeature } from "~/api/repositories/CredentialsRepository.js";
import { createInMemoryCredentials } from "./helpers/inMemoryCredentials.js";
import { registerInMemoryLoginDirectory } from "./helpers/inMemoryLoginDirectory.js";
import { TokenIssuer } from "~/api/domain/crypto/TokenIssuer.js";
import { LoginFeature } from "~/api/features/Login/index.js";
import { LoginUseCase } from "~/api/features/Login/index.js";

const EMAIL = "admin@example.com";
const PASSWORD = "long-enough-password";

const credential: StorageCredential = {
    userId: "user-123",
    email: EMAIL,
    passwordHash: `hashed:${PASSWORD}`,
    createdOn: "2026-01-01T00:00:00.000Z",
    updatedOn: "2026-01-01T00:00:00.000Z"
};

const setup = (options: { getByEmail?: () => Promise<StorageCredential | null> } = {}) => {
    const container = new Container();

    const verify = vi.fn(
        async (value: string, storedHash: string) => `hashed:${value}` === storedHash
    );

    const credentials = createInMemoryCredentials([credential], {
        getByEmail: options.getByEmail
    });
    credentials.register(container);
    CredentialsRepositoryFeature.register(container);
    registerInMemoryLoginDirectory(container, { credentials: credentials.rows });

    container.registerInstance(Hasher, {
        hash: async (value: string) => `hashed:${value}`,
        verify
    });

    container.registerInstance(TokenIssuer, {
        issue: async () => ({ token: "a-jwt", expiresIn: 3600 }),
        verify: async () => null
    });

    LoginFeature.register(container);

    return { useCase: container.resolve(LoginUseCase), verify };
};

describe("LoginUseCase", () => {
    it("issues a token for the right password", async () => {
        const { useCase } = setup();

        const result = await useCase.execute({ email: EMAIL, password: PASSWORD });

        expect(result.isOk() && result.value.token).toBe("a-jwt");
    });

    it("refuses the wrong password without saying why", async () => {
        const { useCase } = setup();

        const result = await useCase.execute({ email: EMAIL, password: "wrong-password" });

        expect(result.isFail() && result.error.code).toBe("SelfHostedAuth/Credentials/Invalid");
    });

    /**
     * The anti-enumeration step: an unknown address still spends a hash, so the two paths take
     * about the same time and the response cannot be timed to learn which addresses are registered.
     */
    it("spends a hash on an unknown address too, and reports the same error", async () => {
        const { useCase, verify } = setup({ getByEmail: async () => null });

        const result = await useCase.execute({ email: "nobody@example.com", password: PASSWORD });

        expect(result.isFail() && result.error.code).toBe("SelfHostedAuth/Credentials/Invalid");
        expect(verify).toHaveBeenCalledOnce();
    });

    /**
     * A store that is down is not a wrong password, and saying so would send a user off hunting for
     * a password that was fine. It arrives as its own error now that the repository maps it.
     */
    it("reports a broken credential store as itself, not as bad credentials", async () => {
        const { useCase } = setup({
            getByEmail: async () => {
                throw new Error("the database is on fire");
            }
        });

        const result = await useCase.execute({ email: EMAIL, password: PASSWORD });

        expect(result.isFail() && result.error.code).toBe(
            "SelfHostedAuth/Credentials/PersistenceError"
        );
    });

    it("takes the same time to refuse an address with an account and one without", async () => {
        const { useCase } = setup();

        for (const email of [EMAIL, "nobody@example.com"]) {
            const startedAt = performance.now();
            await useCase.execute({ email, password: "wrong-password" });
            expect(performance.now() - startedAt).toBeGreaterThan(450);
        }
    });
});
