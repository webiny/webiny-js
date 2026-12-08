import { ConsentLink } from "./ConsentLink.js";
import type { SignInLinkPaths } from "./SignInLinkPaths.js";

interface StoredPendingConsentLink {
    url: string;
    savedAt: number;
}

/**
 * A link Admin keeps through the sign-in (see `SignInLinkPath`), opened before the person signed in, kept so Admin can open it again after the
 * sign-in. Okta, Auth0, Cognito federation and tenant switches all come back to Admin's home page,
 * which would otherwise lose the request.
 */
export class PendingConsentLink {
    // As long as the API keeps a sign-in request. An older link leads to an expired request.
    static readonly LIFETIME_MS = 10 * 60 * 1000;

    private constructor(
        public readonly link: ConsentLink,
        private readonly savedAt: number
    ) {}

    static keep(link: ConsentLink, now: number): PendingConsentLink {
        return new PendingConsentLink(link, now);
    }

    // `null` when the value is missing, malformed or not a link Admin keeps.
    static fromStored(value: string | null, paths: SignInLinkPaths): PendingConsentLink | null {
        if (!value) {
            return null;
        }

        let stored: Partial<StoredPendingConsentLink>;
        try {
            stored = JSON.parse(value);
        } catch {
            return null;
        }
        if (!stored || typeof stored.url !== "string" || typeof stored.savedAt !== "number") {
            return null;
        }

        const link = ConsentLink.fromString(stored.url, paths);
        if (!link) {
            return null;
        }
        return new PendingConsentLink(link, stored.savedAt);
    }

    isFresh(now: number): boolean {
        const age = now - this.savedAt;
        return age >= 0 && age < PendingConsentLink.LIFETIME_MS;
    }

    toStored(): string {
        const stored: StoredPendingConsentLink = {
            url: this.link.toString(),
            savedAt: this.savedAt
        };
        return JSON.stringify(stored);
    }
}
