import { createHash } from "crypto";

/**
 * The folder name of the identity that uploaded a file. Identity ids come from many identity
 * providers and can hold characters a storage path can't (`auth0|123`), so the folder is named
 * after a hash of the id: always the same length, and only hex characters.
 */
export class UserUploadOwner {
    private constructor(private readonly value: string) {}

    static fromIdentityId(identityId: string): UserUploadOwner {
        const hash = createHash("sha256").update(identityId).digest("hex");
        return new UserUploadOwner(hash.slice(0, 16));
    }

    toString(): string {
        return this.value;
    }
}
