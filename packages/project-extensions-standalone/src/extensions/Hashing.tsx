import React from "react";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { BuildParam } from "@webiny/project/extensions/ApiBuildParam.js";

/**
 * Hashing settings for a standalone project. A standalone API always folds a pepper into every hash:
 * it refuses to start without `WEBINY_HASHING_PEPPER` (`EnvStandaloneConfig.fromEnv` in
 * @webiny/api-composition-standalone).
 *
 * The pepper is a secret, so it is an env var only: `.env` for `webiny watch` and `webiny serve`,
 * the environment of a deployed API. This component carries what isn't secret, the scrypt cost, as
 * a build param. Render it only to change it.
 */
export const Hashing = defineExtension({
    type: "Infra/Hashing",
    tags: { runtimeContext: "project", hosting: "standalone" },
    description: "Configure the API's hashing service (scrypt).",
    paramsSchema: z.object({
        cost: z
            .number()
            .int()
            .positive()
            .optional()
            .describe("scrypt CPU/memory cost parameter N (a power of two). Defaults to 16384.")
    }),
    render({ cost }) {
        return <>{cost && <BuildParam paramName="HashingCost" value={cost} />}</>;
    }
});
