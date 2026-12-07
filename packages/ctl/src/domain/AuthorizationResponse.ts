/**
 * What Admin sent the browser back to the loopback listener with (RFC 6749 §4.1.2): a code, or an
 * error. Either way it carries the request's `state` and the server's `iss` (RFC 9207).
 */
export class AuthorizationResponse {
    private constructor(private readonly params: URLSearchParams) {}

    static fromQuery(params: URLSearchParams): AuthorizationResponse {
        return new AuthorizationResponse(params);
    }

    get code(): string | null {
        return this.params.get("code");
    }

    get state(): string | null {
        return this.params.get("state");
    }

    get iss(): string | null {
        return this.params.get("iss");
    }

    // The RFC 6749 error code, e.g. `access_denied`.
    get error(): string | null {
        return this.params.get("error");
    }

    get errorDescription(): string | null {
        return this.params.get("error_description");
    }

    isDenied(): boolean {
        return this.error === "access_denied";
    }
}
