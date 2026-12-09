import crypto from "node:crypto";
import { Result } from "@webiny/feature/api";
import { OAuthProtocolError } from "./OAuthProtocolError.js";

/** A PKCE S256 code challenge (RFC 7636): the base64url SHA-256 of the client's code verifier. */
export class CodeChallenge {
    // RFC 7636 §4.1 and §4.2: 43 to 128 unreserved characters. An S256 challenge is always 43.
    static readonly VERIFIER_PATTERN = /^[A-Za-z0-9\-._~]{43,128}$/;
    static readonly CHALLENGE_PATTERN = /^[A-Za-z0-9\-_]{43}$/;

    private constructor(private readonly challenge: string) {}

    /** The challenge a client sends to `/oauth/authorize`: a base64url SHA-256, no padding. */
    static parse(raw: string): Result<CodeChallenge, OAuthProtocolError> {
        if (!CodeChallenge.CHALLENGE_PATTERN.test(raw)) {
            return Result.fail(
                OAuthProtocolError.invalidRequest(
                    "The code_challenge must be the base64url SHA-256 of the code verifier."
                )
            );
        }
        return Result.ok(new CodeChallenge(raw));
    }

    /** The S256 challenge of a code verifier (RFC 7636 §4.2). */
    static fromVerifier(verifier: string): CodeChallenge {
        return new CodeChallenge(
            crypto.createHash("sha256").update(verifier, "ascii").digest("base64url")
        );
    }

    /** A challenge as storage holds it: checked when it was received. */
    static fromStored(challenge: string): CodeChallenge {
        return new CodeChallenge(challenge);
    }

    /** Whether the verifier the client presents now is the one this challenge was made from. */
    matches(verifier: string): boolean {
        if (!CodeChallenge.VERIFIER_PATTERN.test(verifier)) {
            return false;
        }
        const expected = Buffer.from(this.challenge, "utf8");
        const actual = Buffer.from(CodeChallenge.fromVerifier(verifier).toString(), "utf8");
        return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    }

    toString(): string {
        return this.challenge;
    }
}
