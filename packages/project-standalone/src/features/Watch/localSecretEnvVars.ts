/*
 * create-webiny-project keeps a copy of this list: importing this package would make
 * `npx create-webiny-project` install PGlite and the CLI. A test keeps the two equal.
 */
export const LOCAL_SECRET_ENV_VARS = [
    "WEBINY_UPLOAD_SECRET",
    "WEBINY_SELF_HOSTED_AUTH_SECRET",
    "WEBINY_ENCRYPTION_PASSPHRASE",
    "WEBINY_HASHING_PEPPER"
];
