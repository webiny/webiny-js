import type { BuildParams } from "@webiny/api-core/features/buildParams/index.js";

// Baked by the AWS <Infra.Crypto.*>. Never valid where secrets come from the environment.
const BAKED_ENCRYPTION_PASSPHRASE_BUILD_PARAM = "EncryptionPassphrase";
const BAKED_HASHING_PEPPER_BUILD_PARAM = "HashingPepper";

/**
 * Throws when the build contains the encryption passphrase or the hashing pepper, for the hosting
 * types that read secrets from the environment (`HostingConfig`): the secret would sit in the build,
 * and a different value in env would not match what the project was configured with.
 */
export function assertNoBakedSecrets(buildParams: BuildParams.Interface): void {
    const problems: string[] = [];

    if (buildParams.get<string>(BAKED_ENCRYPTION_PASSPHRASE_BUILD_PARAM)) {
        problems.push(
            "The build contains the encryption passphrase (EncryptionPassphrase build param). In " +
                "webiny.config.tsx, use <Infra.Crypto.Encryption> from webiny/extensions without " +
                "a passphrase, and set WEBINY_ENCRYPTION_PASSPHRASE in the API's environment."
        );
    }

    if (buildParams.get<string>(BAKED_HASHING_PEPPER_BUILD_PARAM)) {
        problems.push(
            "The build contains the hashing pepper (HashingPepper build param). In " +
                "webiny.config.tsx, use <Infra.Crypto.Hashing> from webiny/extensions without a " +
                "pepper, and set WEBINY_HASHING_PEPPER in the API's environment."
        );
    }

    if (problems.length > 0) {
        const message = ["The API build is misconfigured:", ...problems].join("\n  ");
        throw new Error(message);
    }
}
