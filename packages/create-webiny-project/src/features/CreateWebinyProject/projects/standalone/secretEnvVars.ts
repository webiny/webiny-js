/*
 * The secrets a standalone API refuses to start without (the signing secret only while the config
 * has `<SelfHostedAuth />`, which the template does). None of them is in webiny.config: the API
 * reads them from its environment, and `webiny watch` / `webiny serve` load the project's `.env`.
 */
export const SECRET_ENV_VARS = [
    "WEBINY_UPLOAD_SECRET",
    "WEBINY_SELF_HOSTED_AUTH_SECRET",
    "WEBINY_ENCRYPTION_PASSPHRASE",
    "WEBINY_HASHING_PEPPER"
];
