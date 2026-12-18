import { Result } from "@webiny/feature/api";
import { OAuthProtocolError } from "./OAuthProtocolError.js";

/**
 * The scope a client asks for. A token carries its user's full access, so `webiny` is the only
 * scope there is, and asking for none means asking for it.
 */
export class OAuthScope {
    /*
     * The one scope Webiny advertises. A token carries the user's full access, so the scope means
     * nothing on its own; it is there because clients expect `scopes_supported` to list something.
     */
    static readonly WEBINY = "webiny";

    private constructor(private readonly value: string) {}

    /** The scope parameter as the client sent it: space-separated, or missing. */
    static parse(requested: string | undefined): Result<OAuthScope, OAuthProtocolError> {
        const values = (requested ?? "").split(" ").filter(Boolean);
        const unknown = values.filter(value => value !== OAuthScope.WEBINY);
        if (unknown.length > 0) {
            return Result.fail(
                OAuthProtocolError.invalidScope(
                    `Unknown scope "${unknown.join(" ")}". The only scope is "${OAuthScope.WEBINY}".`
                )
            );
        }
        return Result.ok(new OAuthScope(OAuthScope.WEBINY));
    }

    toString(): string {
        return this.value;
    }
}
