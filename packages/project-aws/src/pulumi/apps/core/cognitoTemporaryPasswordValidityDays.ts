/**
 * How many days a temporary password (set when an admin creates a user) stays valid.
 * Cognito's own default, and what Webiny used before the value could be configured.
 */
export const DEFAULT_TEMPORARY_PASSWORD_VALIDITY_DAYS = 7;

/**
 * Cognito accepts 0 to 365 days.
 */
export const MIN_TEMPORARY_PASSWORD_VALIDITY_DAYS = 0;
export const MAX_TEMPORARY_PASSWORD_VALIDITY_DAYS = 365;

/**
 * Reads the `COGNITO_TEMPORARY_PASSWORD_VALIDITY_DAYS` value set by the `<Cognito/>` extension.
 * Without a value, the default (7 days) is used.
 */
export const getTemporaryPasswordValidityDays = (value: string | undefined): number => {
    if (value === undefined || value.trim() === "") {
        return DEFAULT_TEMPORARY_PASSWORD_VALIDITY_DAYS;
    }

    const days = Number(value);
    if (
        !Number.isInteger(days) ||
        days < MIN_TEMPORARY_PASSWORD_VALIDITY_DAYS ||
        days > MAX_TEMPORARY_PASSWORD_VALIDITY_DAYS
    ) {
        throw new Error(
            `Invalid Cognito temporary password validity "${value}": it must be a whole number of days, from ${MIN_TEMPORARY_PASSWORD_VALIDITY_DAYS} to ${MAX_TEMPORARY_PASSWORD_VALIDITY_DAYS}.`
        );
    }

    return days;
};
