import { createHash } from "node:crypto";
import { timingSafeEqual } from "node:crypto";

export class SetupToken {
    private constructor(private readonly token: string) {}

    static fromEnv(env: Record<string, string | undefined>): SetupToken {
        return new SetupToken(env.WEBINY_SETUP_TOKEN?.trim() ?? "");
    }

    allows(request: Request): boolean {
        if (!this.token) {
            return false;
        }
        const given = request.headers.get("authorization") ?? "";
        // Hashes have one length, which the comparison needs, and hide the token's own.
        const expectedHash = createHash("sha256").update(`Bearer ${this.token}`).digest();
        const givenHash = createHash("sha256").update(given).digest();
        return timingSafeEqual(expectedHash, givenHash);
    }
}
