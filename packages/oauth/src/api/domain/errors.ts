import { BaseError } from "@webiny/feature/api";
import {
    AUTHORIZATION_REQUEST_NOT_FOUND,
    DEVICE_AUTHORIZATION_NOT_FOUND,
    NO_TENANT_ACCESS,
    type AuthorizationRequestNotFoundData,
    type DeviceAuthorizationNotFoundData,
    type NoTenantAccessData
} from "~/shared/errors.js";

export class OAuthPersistenceError extends BaseError<{ modelId: string }> {
    override readonly code = "OAuth/Record/PersistenceError" as const;

    constructor(modelId: string, error: Error | { message: string }) {
        super({
            message: error.message,
            data: { modelId }
        });
    }

    // Whatever a storage call failed or threw with.
    static from(modelId: string, error: unknown): OAuthPersistenceError {
        if (error instanceof Error) {
            return new OAuthPersistenceError(modelId, error);
        }
        if (error && typeof error === "object" && "message" in error) {
            return new OAuthPersistenceError(modelId, { message: String(error.message) });
        }
        return new OAuthPersistenceError(modelId, { message: String(error) });
    }
}

export class InvalidSigningKeyError extends BaseError {
    override readonly code = "OAuth/SigningKey/Invalid" as const;

    constructor(reason: string) {
        super({
            message: `The OAuth signing key is not valid: ${reason}`
        });
    }
}

export class InvalidIssuerDomainError extends BaseError<{ value: string }> {
    override readonly code = "OAuth/IssuerDomain/Invalid" as const;

    // `message` is the whole sentence the project's author reads, naming the value and the fix.
    constructor(value: string, message: string) {
        super({ message, data: { value } });
    }
}

export class IssuerUnknownError extends BaseError {
    override readonly code = "OAuth/Issuer/Unknown" as const;

    constructor() {
        super({
            message:
                "The API doesn't know its public URL, so it can't name itself as the OAuth issuer."
        });
    }
}

export class AdminUrlUnknownError extends BaseError {
    override readonly code = "OAuth/AdminUrl/Unknown" as const;

    constructor() {
        super({
            message:
                "The API doesn't know the Admin app's URL, so it can't send the browser there to sign in. Deploy the Admin app and try again in a minute. On a standalone server, set WEBINY_ADMIN_URL."
        });
    }
}

export class AuthorizationRequestNotFoundError extends BaseError<AuthorizationRequestNotFoundData> {
    override readonly code = AUTHORIZATION_REQUEST_NOT_FOUND;

    constructor(id: string) {
        super({
            message:
                "This sign-in request has expired or was already used. Start the sign-in again from the app that sent you here.",
            data: { id }
        });
    }
}

export class DeviceAuthorizationNotFoundError extends BaseError<DeviceAuthorizationNotFoundData> {
    override readonly code = DEVICE_AUTHORIZATION_NOT_FOUND;

    constructor(userCode: string) {
        super({
            message:
                "No login is waiting for this code. Check the code, or start the login again on the device.",
            data: { userCode }
        });
    }
}

export class OAuthNotAuthenticatedError extends BaseError {
    override readonly code = "OAuth/Session/NotAuthenticated" as const;

    constructor() {
        super({ message: "Sign in to Webiny first." });
    }
}

/** A client acting through a Webiny token may not approve logins: it could extend its own access. */
export class OAuthClientNotAllowedError extends BaseError {
    override readonly code = "OAuth/Client/NotAllowed" as const;

    constructor() {
        super({
            message:
                "Logins can only be approved by a person signed in to Admin, not with an OAuth token."
        });
    }
}

export class NoTenantAccessError extends BaseError<NoTenantAccessData> {
    override readonly code = NO_TENANT_ACCESS;

    constructor(tenant: string) {
        super({
            message: `You have no access in tenant "${tenant}", so the app can't be allowed there. Pick only tenants you can use.`,
            data: { tenant }
        });
    }
}

/** Approving a login without ticking any tenant: a grant has to cover at least one. */
export class NoTenantsSelectedError extends BaseError {
    override readonly code = "OAuth/Tenant/NoneSelected" as const;

    constructor() {
        super({ message: "Pick at least one tenant to allow the app in." });
    }
}

/**
 * A grant's user can no longer do anything in one of the tenants it covers: their user record or
 * every role there was removed. The grant still works in its other tenants.
 */
export class GrantTenantAccessLostError extends BaseError<{ tenant: string }> {
    override readonly code = "OAuth/Grant/TenantAccessLost" as const;

    constructor(tenant: string) {
        super({
            message: `The user this connection acts for has no access in tenant "${tenant}" any more. Use another of its tenants, or ask the user to restore their access there.`,
            data: { tenant }
        });
    }
}

export class InvalidAccessTokenError extends BaseError<{ expired: boolean }> {
    override readonly code = "OAuth/AccessToken/Invalid" as const;

    constructor(message: string, expired = false) {
        super({ message, data: { expired } });
    }
}

/** A `client_id` Webiny doesn't know, or whose metadata document can't be used. */
export class OAuthUnknownClientError extends BaseError<{ clientId: string }> {
    override readonly code = "OAuth/Client/Unknown" as const;

    constructor(clientId: string, reason?: string) {
        super({
            message: reason ?? `Unknown client "${clientId}".`,
            data: { clientId }
        });
    }
}

/** A value that should be an IP address is something else, such as a host name. */
export class NotAnIpAddressError extends BaseError<{ address: string }> {
    override readonly code = "OAuth/NetworkAddress/NotAnIp" as const;

    constructor(address: string) {
        super({
            message: `"${address}" isn't an IP address.`,
            data: { address }
        });
    }
}

/** A client's metadata document is on a host that isn't public, so Webiny won't fetch it. */
export class PrivateAddressError extends BaseError {
    override readonly code = "OAuth/MetadataDocument/PrivateAddress" as const;

    constructor() {
        super({ message: "it points to a private, loopback or link-local address" });
    }
}

/** Fetching a client's metadata document failed: the address, the response or the network. */
export class MetadataDocumentFetchError extends BaseError<{ url: string }> {
    override readonly code = "OAuth/MetadataDocument/FetchFailed" as const;

    constructor(url: string, reason: string) {
        super({
            message: `Couldn't fetch the client metadata document at ${url}: ${reason}`,
            data: { url }
        });
    }
}

/**
 * The grant's revalidator refused it on refresh: by default, its user can no longer do anything in
 * any tenant the grant covers. The grant is revoked, and the client has to sign in again.
 */
export class GrantRevalidationError extends BaseError<{ grantId: string }> {
    override readonly code = "OAuth/Grant/RevalidationFailed" as const;

    constructor(grantId: string, reason: string) {
        super({ message: reason, data: { grantId } });
    }
}

/** A connection the person can't see: not theirs, not in their tenant, already ended, or unknown. */
export class ConnectionNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "OAuth/Connection/NotFound" as const;

    constructor(id: string) {
        super({
            message: "This connection doesn't exist or has already ended.",
            data: { id }
        });
    }
}

/** Listing or revoking a tenant's connections without the `oauth.connection` permission. */
export class ConnectionsNotAuthorizedError extends BaseError {
    override readonly code = "OAuth/Connection/NotAuthorized" as const;

    constructor() {
        super({ message: "You don't have permission to manage this tenant's connected apps." });
    }
}
