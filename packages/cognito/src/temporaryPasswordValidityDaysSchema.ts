import { z } from "zod";

/**
 * `temporaryPasswordValidityDays` prop of `<Cognito/>`. Cognito accepts 0 to 365 days; without
 * the prop the user pool keeps its default of 7 days.
 */
export const temporaryPasswordValidityDaysSchema = z
    .number()
    .int()
    .min(0)
    .max(365)
    .describe(
        "How many days a temporary password (set when an admin creates a user) stays valid, from 0 to 365. Users who don't sign in within that time need an admin to reset their password. Defaults to 7."
    )
    .optional();
