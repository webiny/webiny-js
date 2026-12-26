import type { RefreshToken } from "./RefreshToken.js";

/**
 * When each of a set of grants was last used: when its newest refresh token was issued. Every code
 * exchange and every refresh issues one, so that is the last time the app got tokens.
 */
export class GrantLastUses {
    private constructor(private readonly byGrant: ReadonlyMap<string, number>) {}

    static fromRefreshTokens(tokens: RefreshToken[]): GrantLastUses {
        const byGrant = new Map<string, number>();
        for (const token of tokens) {
            const known = byGrant.get(token.grantId);
            if (known === undefined || token.createdAt > known) {
                byGrant.set(token.grantId, token.createdAt);
            }
        }
        return new GrantLastUses(byGrant);
    }

    static none(): GrantLastUses {
        return new GrantLastUses(new Map());
    }

    /** When the grant was last used; `null` for one that never got tokens, or whose are gone. */
    of(grantId: string): number | null {
        return this.byGrant.get(grantId) ?? null;
    }
}
