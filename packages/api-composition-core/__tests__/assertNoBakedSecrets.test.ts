import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { assertNoBakedSecrets } from "~/index.js";
import { createTestBuildParams } from "./createTestBuildParams.js";

describe("assertNoBakedSecrets", () => {
    it("passes a build that bakes no secrets", () => {
        const buildParams = createTestBuildParams({
            EncryptionAlgorithm: "aes-128-gcm",
            HashingCost: 32768
        });

        expect(() => assertNoBakedSecrets(buildParams)).not.toThrow();
    });

    it("refuses a build that bakes the passphrase or pepper", () => {
        const buildParams = createTestBuildParams({
            EncryptionPassphrase: "baked-passphrase",
            HashingPepper: "baked-pepper"
        });

        expect(() => assertNoBakedSecrets(buildParams)).toThrowError(
            [
                "The API build is misconfigured:",
                "The build contains the encryption passphrase (EncryptionPassphrase build param). In webiny.config.tsx, use <Infra.Crypto.Encryption> from webiny/extensions without a passphrase, and set WEBINY_ENCRYPTION_PASSPHRASE in the API's environment.",
                "The build contains the hashing pepper (HashingPepper build param). In webiny.config.tsx, use <Infra.Crypto.Hashing> from webiny/extensions without a pepper, and set WEBINY_HASHING_PEPPER in the API's environment."
            ].join("\n  ")
        );
    });
});
