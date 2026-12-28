import { createHash } from "node:crypto";
import { normalizeEmail } from "./normalizeEmail.js";

/*
 * The keys of root's map from a login's email to its tenant. An email is in a key only as a hash, so
 * root holds no readable emails.
 */
export class LoginEmailKeys {
    /* How far each storage's logins were added to the map is in a collection of its own. */
    static readonly INDEXED_STORAGES = "selfHostedAuth:indexedStorages";

    /* There while the task that adds them runs, and for a while after it failed. */
    static readonly INDEXING_STARTED = "selfHostedAuth:indexingStarted";

    static email(email: string): string {
        const hash = createHash("sha256").update(normalizeEmail(email)).digest("hex");
        return `selfHostedAuth:emails:${hash}`;
    }

    static indexedStorage(storageId: string): string {
        return `${LoginEmailKeys.INDEXED_STORAGES}:${storageId}`;
    }
}
