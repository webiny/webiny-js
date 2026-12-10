/** An identity's email, as the OAuth screens and `whoami` show it: the real one, or none. */
export class IdentityEmail {
    // What `IdentityProfile.email` falls back to when the identity has no email: `id:<identity id>`.
    static readonly NO_EMAIL_PREFIX = "id:";

    private constructor() {}

    /** The identity's real email, or `null` when its profile only has the fallback. */
    static fromProfile(profileEmail: string): string | null {
        return profileEmail && !profileEmail.startsWith(IdentityEmail.NO_EMAIL_PREFIX)
            ? profileEmail
            : null;
    }
}
