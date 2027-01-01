import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { EnvStandaloneConfig } from "~/config/EnvStandaloneConfig.js";

const validEnv = {
    WEBINY_API_URL: "https://api.staging.example.com/",
    WEBINY_ADMIN_URL: "https://admin.staging.example.com",
    WEBINY_UPLOAD_SECRET: "staging-upload-secret",
    WEBINY_ENCRYPTION_PASSPHRASE: "staging-passphrase",
    WEBINY_HASHING_PEPPER: "staging-pepper"
};

describe("EnvStandaloneConfig", () => {
    it("reads every setting from env", () => {
        const config = EnvStandaloneConfig.fromEnv(validEnv);

        expect(config.hosting.apiUrl.toString()).toBe("https://api.staging.example.com");
        expect(config.hosting.adminUrl.toString()).toBe("https://admin.staging.example.com");
        expect(config.hosting.encryption).toEqual({ passphrase: "staging-passphrase", salt: "" });
        expect(config.hosting.hashing).toEqual({ pepper: "staging-pepper" });
        expect(config.fileStorage).toEqual({ uploadSecret: "staging-upload-secret" });
    });

    it("keeps the upload secret exactly as given, so signatures match", () => {
        const config = EnvStandaloneConfig.fromEnv({
            ...validEnv,
            WEBINY_UPLOAD_SECRET: " upload secret "
        });

        expect(config.fileStorage.uploadSecret).toBe(" upload secret ");
    });

    it("names every missing or blank required variable in one error", () => {
        expect(() => EnvStandaloneConfig.fromEnv({ WEBINY_UPLOAD_SECRET: "   " })).toThrowError(
            [
                "The standalone API is missing required configuration:",
                "WEBINY_API_URL is not set.",
                "WEBINY_ENCRYPTION_PASSPHRASE is not set.",
                "WEBINY_HASHING_PEPPER is not set.",
                "WEBINY_UPLOAD_SECRET is not set."
            ].join("\n  ")
        );
    });

    it("has no Redis URL unless one is set", () => {
        const config = EnvStandaloneConfig.fromEnv(validEnv);

        expect(config.redisUrl).toBeUndefined();
    });

    it("reads the Redis URL", () => {
        const config = EnvStandaloneConfig.fromEnv({
            ...validEnv,
            WEBINY_REDIS_URL: "rediss://user:secret@valkey.internal:6380"
        });

        expect(config.redisUrl).toBe("rediss://user:secret@valkey.internal:6380");
    });

    // The value may hold a password, so the error does not repeat it.
    it("rejects a Redis URL with another scheme without echoing it", () => {
        expect(() =>
            EnvStandaloneConfig.fromEnv({
                ...validEnv,
                WEBINY_REDIS_URL: "http://user:secret@valkey"
            })
        ).toThrowError(
            [
                "The standalone API is missing required configuration:",
                "WEBINY_REDIS_URL must start with redis:// or rediss://."
            ].join("\n  ")
        );
    });

    it("leaves the keep-alive timeout to the server's default unless one is set", () => {
        const config = EnvStandaloneConfig.fromEnv(validEnv);

        expect(config.keepAliveTimeoutMs).toBeUndefined();
    });

    it("reads the keep-alive timeout", () => {
        const config = EnvStandaloneConfig.fromEnv({
            ...validEnv,
            WEBINY_KEEP_ALIVE_TIMEOUT_MS: "610000"
        });

        expect(config.keepAliveTimeoutMs).toBe(610_000);
    });

    it.each(["0", "-1", "65.5", "65s"])("rejects a keep-alive timeout of %s", value => {
        const read = () =>
            EnvStandaloneConfig.fromEnv({ ...validEnv, WEBINY_KEEP_ALIVE_TIMEOUT_MS: value });

        expect(read).toThrowError(
            `WEBINY_KEEP_ALIVE_TIMEOUT_MS must be a positive whole number of milliseconds: "${value}".`
        );
    });
});
