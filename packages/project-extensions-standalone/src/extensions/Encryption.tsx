import React from "react";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { BuildParam } from "@webiny/project/extensions/ApiBuildParam.js";

const SUPPORTED_ALGORITHMS = ["aes-128-gcm", "aes-192-gcm", "aes-256-gcm"] as const;

/**
 * Encryption settings for a standalone project. A standalone API always encrypts: it refuses to start
 * without `WEBINY_ENCRYPTION_PASSPHRASE` (`EnvStandaloneConfig.fromEnv` in @webiny/api-composition-standalone).
 *
 * The passphrase and the optional salt (`WEBINY_ENCRYPTION_SALT`) are secrets, so they are env vars
 * only: `.env` for `webiny watch` and `webiny serve`, the environment of a deployed API. This
 * component carries what isn't secret, the algorithm, as a build param. Render it only to change it.
 */
export const Encryption = defineExtension({
    type: "Infra/Encryption",
    tags: { runtimeContext: "project", hosting: "standalone" },
    description: "Choose the API's encryption algorithm (encryption is always on in standalone).",
    paramsSchema: z.object({
        // Secrets are env vars only. Behind `Infra.Crypto.Encryption`'s hosting switch the AWS props
        // still type-check, so a value passed here fails the build instead of being dropped silently.
        passphrase: z
            .never({ error: "Remove `passphrase`: set WEBINY_ENCRYPTION_PASSPHRASE instead." })
            .optional(),
        salt: z.never({ error: "Remove `salt`: set WEBINY_ENCRYPTION_SALT instead." }).optional(),
        algorithm: z
            .enum(SUPPORTED_ALGORITHMS)
            .optional()
            .describe("AES-GCM algorithm. Defaults to aes-256-gcm.")
    }),
    render({ algorithm }) {
        return <>{algorithm && <BuildParam paramName="EncryptionAlgorithm" value={algorithm} />}</>;
    }
});
