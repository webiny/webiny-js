/*
 * The project's hosting type, as the `webiny` bins set it. Unset (a config rendered outside the CLI):
 * AWS, which the package was first built for.
 */
export const isStandaloneHosting = (): boolean => process.env.WEBINY_HOSTING_TYPE === "standalone";
