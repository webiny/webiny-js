import { BaseError } from "@webiny/feature/api";

/** The error codes of RFC 6749 §4.1.2.1 and §5.2, RFC 8628 §3.5 and RFC 7009 §2.2.1. */
export type OAuthErrorCode =
    | "invalid_request"
    | "invalid_client"
    | "invalid_grant"
    | "unauthorized_client"
    | "unsupported_grant_type"
    | "unsupported_response_type"
    | "unsupported_token_type"
    | "invalid_scope"
    | "access_denied"
    | "server_error"
    | "authorization_pending"
    | "slow_down"
    | "expired_token";

export interface OAuthProtocolErrorData {
    error: OAuthErrorCode;
}

/**
 * An answer the OAuth endpoints give a client, in the protocol's own words: `error` is what the
 * client acts on, the message is the `error_description` a person reads.
 */
export class OAuthProtocolError extends BaseError<OAuthProtocolErrorData> {
    override readonly code = "OAuth/Request/ProtocolError" as const;

    private constructor(error: OAuthErrorCode, description: string) {
        super({ message: description, data: { error } });
    }

    get error(): OAuthErrorCode {
        return this.data.error;
    }

    /** What the token, device and revocation endpoints answer with (RFC 6749 §5.2). */
    get status(): number {
        if (this.data.error === "invalid_client") {
            return 401;
        }
        if (this.data.error === "server_error") {
            return 500;
        }
        return 400;
    }

    /** The JSON body of an error response (RFC 6749 §5.2). */
    toResponseBody() {
        return { error: this.data.error, error_description: this.message };
    }

    static invalidRequest(description: string) {
        return new OAuthProtocolError("invalid_request", description);
    }

    static invalidClient(description: string) {
        return new OAuthProtocolError("invalid_client", description);
    }

    static invalidGrant(description: string) {
        return new OAuthProtocolError("invalid_grant", description);
    }

    static unauthorizedClient(description: string) {
        return new OAuthProtocolError("unauthorized_client", description);
    }

    static unsupportedGrantType(description: string) {
        return new OAuthProtocolError("unsupported_grant_type", description);
    }

    static unsupportedResponseType(description: string) {
        return new OAuthProtocolError("unsupported_response_type", description);
    }

    static invalidScope(description: string) {
        return new OAuthProtocolError("invalid_scope", description);
    }

    static accessDenied(description: string) {
        return new OAuthProtocolError("access_denied", description);
    }

    static serverError(description: string) {
        return new OAuthProtocolError("server_error", description);
    }

    static authorizationPending() {
        return new OAuthProtocolError(
            "authorization_pending",
            "The user hasn't approved the login yet."
        );
    }

    static slowDown(interval: number) {
        return new OAuthProtocolError(
            "slow_down",
            `Polling too often. Wait at least ${interval} seconds between requests.`
        );
    }

    static expiredToken() {
        return new OAuthProtocolError(
            "expired_token",
            "The device code has expired or doesn't exist. Start the login again."
        );
    }
}
