/*
 * The secrets a standalone API refuses to start without (the signing secret only while the config
 * has `<SelfHostedAuth />`, which the template does). None of them is in webiny.config: the API
 * reads them from its environment, and `webiny watch` / `webiny serve` load the project's `.env`.
 *
 * A copy of `LOCAL_SECRET_ENV_VARS` in @webiny/project-standalone, which `webiny watch` uses to fill
 * in a cloned project's `.env`. Importing it would make `npx create-webiny-project` install PGlite
 * and the CLI. A test in project-standalone keeps the two lists equal.
 */
export const SECRET_ENV_VARS = [
    "WEBINY_UPLOAD_SECRET",
    "WEBINY_SELF_HOSTED_AUTH_SECRET",
    "WEBINY_ENCRYPTION_PASSPHRASE",
    "WEBINY_HASHING_PEPPER"
];
