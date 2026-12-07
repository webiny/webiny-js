import crypto from "node:crypto";

/**
 * An opaque value Webiny hands out: an authorization code, a refresh token, a device code or a client
 * secret. Only its SHA-256 hash is stored (as the record's id, for all but a secret), so a leaked
 * database holds nothing that can be presented, and a lookup is a single read by id.
 */
export class OpaqueToken {
    private constructor(private readonly token: string) {}

    /** A new token: 256 random bits, base64url. */
    static generate(): OpaqueToken {
        return new OpaqueToken(crypto.randomBytes(32).toString("base64url"));
    }

    /** A token a client presented. */
    static from(token: string): OpaqueToken {
        return new OpaqueToken(token);
    }

    /** The SHA-256 of the token, hex: the id its record is stored under. */
    hash(): string {
        return crypto.createHash("sha256").update(this.token, "utf8").digest("hex");
    }

    /** Whether this is the token stored as `hash`, compared in constant time. */
    matchesHash(hash: string): boolean {
        const expected = Buffer.from(hash, "hex");
        const actual = Buffer.from(this.hash(), "hex");
        if (expected.length !== actual.length) {
            return false;
        }
        return crypto.timingSafeEqual(expected, actual);
    }

    toString(): string {
        return this.token;
    }
}
