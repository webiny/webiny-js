import { createHash } from "node:crypto";
import { randomBytes } from "node:crypto";

/** A PKCE code verifier (RFC 7636 §4.1): kept by the CLI, its S256 challenge sent to Admin. */
export class CodeVerifier {
    private constructor(private readonly verifier: string) {}

    // 32 random bytes: a 43-character base64url verifier, the RFC's recommended size.
    static generate(): CodeVerifier {
        const bytes = randomBytes(32);
        return new CodeVerifier(bytes.toString("base64url"));
    }

    // `BASE64URL(SHA256(verifier))` (RFC 7636 §4.2).
    challenge(): string {
        const digest = createHash("sha256").update(this.verifier, "ascii").digest();
        return digest.toString("base64url");
    }

    toString(): string {
        return this.verifier;
    }
}
