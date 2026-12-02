/**
 * Build param written by every `<SelfHostedAuth />`. The standalone API registers self-hosted auth,
 * and requires `WEBINY_SELF_HOSTED_AUTH_SECRET`, only when the build has it. A project that signs in
 * through another identity provider (Okta, Auth0) leaves `<SelfHostedAuth />` out and needs no
 * signing secret.
 */
export const SELF_HOSTED_AUTH_BUILD_PARAM = "SelfHostedAuth";

/**
 * Reads the flag. Only `true` (boolean, or the string a build param may serialize to) counts, so a
 * build without `<SelfHostedAuth />` has no self-hosted auth.
 */
export const isSelfHostedAuthInBuild = (value: boolean | string | null | undefined): boolean => {
    return value === true || value === "true";
};

/**
 * Build param written by `<SelfHostedAuth cliPasswordReset={...} />` and read by the API when
 * deciding whether to expose the CLI reset mutation. Named here rather than spelled out on both
 * sides, so the config and the API cannot disagree about it.
 *
 * Absent means enabled, and only an explicit `false` turns it off. Opt-out rather than opt-in:
 * the escape hatch is most wanted by whoever has not thought about it, and a project configured
 * before this flag existed keeps it.
 *
 * This flag is NOT what makes the mutation safe, and nothing should be relaxed on the assumption
 * that it is. The mutation is unauthenticated; the signing secret is the only thing standing
 * between a caller and an arbitrary password write, and it already permits minting a login token
 * for any user, so the endpoint grants nothing a leaked secret did not already grant. The flag
 * exists as a kill switch for a flaw in `verifyCliResetToken` (a dropped audience check, a
 * widened `algorithms` list) and as an answer for deployments that must be able to state no such
 * endpoint exists. Keep the verification strict on its own merits.
 */
export const CLI_PASSWORD_RESET_BUILD_PARAM = "SelfHostedAuthCliPasswordReset";

/**
 * Build param carrying the login token lifetime in seconds, written by
 * `<SelfHostedAuth tokenExpiresIn={...} />` and read by `TokenIssuer`. Absent means the default
 * (12 hours). Named here for the same reason as the two above: a typo on either side is silent,
 * and the only symptom is sessions that outlive their configured lifetime.
 */
export const TOKEN_EXPIRES_IN_BUILD_PARAM = "SelfHostedAuthTokenExpiresIn";

/**
 * Build param written by `<SelfHostedAuth emailPasswordReset={...} />`, read when building the
 * schema to decide whether the self-service reset mutations exist.
 *
 * Absent means enabled, like the CLI flag, and for the same reason: the projects most in need of a
 * way back into their own admin are the ones that never thought about it. Turning it off is for
 * installations that must be able to say no self-service reset exists.
 */
export const EMAIL_PASSWORD_RESET_BUILD_PARAM = "SelfHostedAuthEmailPasswordReset";

/**
 * Reads the flag the way both the API and the CLI need to read it. Only an explicit `false`
 * (boolean or the string a build param may serialize to) turns the feature off.
 */
export const isCliPasswordResetEnabled = (value: boolean | string | null | undefined): boolean => {
    return value !== false && value !== "false";
};

/** Same rule as the CLI flag: absent means on, only an explicit `false` turns it off. */
export const isEmailPasswordResetEnabled = (
    value: boolean | string | null | undefined
): boolean => {
    return value !== false && value !== "false";
};
