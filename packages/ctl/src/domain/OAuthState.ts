import { randomBytes } from "node:crypto";
import { timingSafeEqual } from "node:crypto";

/**
 * The `state` of an authorization request: the loopback listener accepts only the response that
 * carries it back, so a page can't feed the CLI a code from another login (RFC 6749 §10.12).
 */
export class OAuthState {
    private constructor(private readonly state: string) {}

    static generate(): OAuthState {
        const bytes = randomBytes(16);
        return new OAuthState(bytes.toString("base64url"));
    }

    matches(received: string | null): boolean {
        if (received === null) {
            return false;
        }
        const expected = Buffer.from(this.state);
        const actual = Buffer.from(received);
        if (expected.length !== actual.length) {
            return false;
        }
        return timingSafeEqual(expected, actual);
    }

    toString(): string {
        return this.state;
    }
}
