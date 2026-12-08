import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Grant } from "~/api/domain/Grant.js";
import type { GrantTenants } from "~/api/domain/GrantTenants.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import type { AuthorizationRequest } from "~/api/domain/AuthorizationRequest.js";
import type { DeviceAuthorization } from "~/api/domain/DeviceAuthorization.js";
import type { ClientRegistration } from "~/api/domain/types.js";
import type { OAuthIdentitySnapshot } from "~/api/domain/types.js";
import type { AuthorizationRequestNotFoundError } from "~/api/domain/errors.js";
import type { DeviceAuthorizationNotFoundError } from "~/api/domain/errors.js";
import type { NoTenantAccessError } from "~/api/domain/errors.js";
import type { NoTenantsSelectedError } from "~/api/domain/errors.js";
import type { OAuthClientNotAllowedError } from "~/api/domain/errors.js";
import type { OAuthNotAuthenticatedError } from "~/api/domain/errors.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface ConsentTenant {
    id: string;
    name: string;
}

export interface ConsentingUserValue {
    identity: OAuthIdentitySnapshot;
    // The tenant Admin is in: the consent screen starts with it ticked.
    tenant: ConsentTenant;
}

export interface IConsentingUserErrors {
    notAuthenticated: OAuthNotAuthenticatedError;
    clientNotAllowed: OAuthClientNotAllowedError;
}

type ConsentingUserError = IConsentingUserErrors[keyof IConsentingUserErrors];

/**
 * The person approving or denying a login in Admin: signed in with the project's IdP, in the
 * tenant Admin is in. A request made with a Webiny access token is refused, so a client can never
 * approve a login and extend its own access.
 */
export interface IConsentingUser {
    get(): Promise<Result<ConsentingUserValue, ConsentingUserError>>;
    /**
     * The tenants the user can allow a client in, as the consent screen offers them: those they
     * have a user record in, and the tenant Admin is in when they can do anything there.
     */
    listTenants(user: ConsentingUserValue): Promise<ConsentTenant[]>;
    // Whether every one of `tenants` is among those `listTenants` offers.
    assertCanGrant(
        user: ConsentingUserValue,
        tenants: GrantTenants
    ): Promise<Result<void, NoTenantAccessError>>;
}

export const ConsentingUser = createAbstraction<IConsentingUser>("OAuth/ConsentingUser");

export namespace ConsentingUser {
    export type Interface = IConsentingUser;
    export type Value = ConsentingUserValue;
    export type Error = ConsentingUserError;
}

/** Who is asking, as the consent screen shows it. */
export interface ConsentClientDetails {
    clientId: string;
    clientName: string;
    // How Webiny knows the client: it registered itself, or it's named by its metadata document.
    clientRegistration: ClientRegistration;
    // `https` links the client gave, if any.
    clientLogoUri: string | null;
    clientUri: string | null;
}

/** A pending `/oauth/authorize` request, as the consent screen shows it. */
export interface AuthorizationRequestDetails extends ConsentClientDetails {
    id: string;
    // Where the code goes, e.g. `127.0.0.1:53123`.
    redirectHost: string;
    // The tenant Admin is in, ticked at first.
    tenant: ConsentTenant;
    // Every tenant the user can tick.
    tenants: ConsentTenant[];
    // ISO 8601.
    expiresAt: string;
}

/** Where Admin sends the browser after the user decided: the client's redirect URI. */
export interface AuthorizationDecision {
    redirectUrl: string;
}

type AuthorizationRequestError =
    | ConsentingUserError
    | AuthorizationRequestNotFoundError
    | OAuthPersistenceError;

type ApproveAuthorizationRequestError =
    | AuthorizationRequestError
    | NoTenantsSelectedError
    | NoTenantAccessError;

export interface IGetAuthorizationRequestUseCase {
    execute(id: string): Promise<Result<AuthorizationRequestDetails, AuthorizationRequestError>>;
}

export const GetAuthorizationRequestUseCase = createAbstraction<IGetAuthorizationRequestUseCase>(
    "OAuth/GetAuthorizationRequestUseCase"
);

export namespace GetAuthorizationRequestUseCase {
    export type Interface = IGetAuthorizationRequestUseCase;
    export type Error = AuthorizationRequestError;
    export type Details = AuthorizationRequestDetails;
}

type AuthorizationRequestClientError = AuthorizationRequestNotFoundError | OAuthPersistenceError;

/**
 * Who is behind a pending `/oauth/authorize` request, for Admin's sign-in screen, before anyone
 * has signed in. Needs no sign-in, so it answers with the client and nothing else: never the
 * redirect, the state, the challenge or a tenant. Only the app's own link carries the request id,
 * a long random value. Expired, used or unknown requests read as not found.
 */
export interface IGetAuthorizationRequestClientUseCase {
    execute(id: string): Promise<Result<ConsentClientDetails, AuthorizationRequestClientError>>;
}

export const GetAuthorizationRequestClientUseCase =
    createAbstraction<IGetAuthorizationRequestClientUseCase>(
        "OAuth/GetAuthorizationRequestClientUseCase"
    );

export namespace GetAuthorizationRequestClientUseCase {
    export type Interface = IGetAuthorizationRequestClientUseCase;
    export type Error = AuthorizationRequestClientError;
    export type Details = ConsentClientDetails;
}

/**
 * The user allows the client in the tenants they ticked, each one they can use: a grant is created
 * with a snapshot of the identity (never its permissions), and the client gets a single-use code at
 * its redirect URI.
 */
export interface IApproveAuthorizationRequestUseCase {
    execute(
        id: string,
        tenants: string[]
    ): Promise<Result<AuthorizationDecision, ApproveAuthorizationRequestError>>;
}

export const ApproveAuthorizationRequestUseCase =
    createAbstraction<IApproveAuthorizationRequestUseCase>(
        "OAuth/ApproveAuthorizationRequestUseCase"
    );

export namespace ApproveAuthorizationRequestUseCase {
    export type Interface = IApproveAuthorizationRequestUseCase;
    export type Error = ApproveAuthorizationRequestError;
    export type Decision = AuthorizationDecision;
}

/** The user refuses: the client gets `access_denied` at its redirect URI. */
export interface IDenyAuthorizationRequestUseCase {
    execute(id: string): Promise<Result<AuthorizationDecision, AuthorizationRequestError>>;
}

export const DenyAuthorizationRequestUseCase = createAbstraction<IDenyAuthorizationRequestUseCase>(
    "OAuth/DenyAuthorizationRequestUseCase"
);

export namespace DenyAuthorizationRequestUseCase {
    export type Interface = IDenyAuthorizationRequestUseCase;
    export type Error = AuthorizationRequestError;
    export type Decision = AuthorizationDecision;
}

/** A device login waiting for its user code, as the Device page shows it. */
export interface DeviceAuthorizationDetails extends ConsentClientDetails {
    // As shown: `BDFG-HJKL`.
    userCode: string;
    // As on an authorization request.
    tenant: ConsentTenant;
    tenants: ConsentTenant[];
    // ISO 8601.
    expiresAt: string;
}

export interface DeviceAuthorizationDecision {
    userCode: string;
    status: "approved" | "denied";
}

type DeviceAuthorizationError =
    | ConsentingUserError
    | DeviceAuthorizationNotFoundError
    | OAuthPersistenceError;

type ApproveDeviceAuthorizationError =
    | DeviceAuthorizationError
    | NoTenantsSelectedError
    | NoTenantAccessError;

export interface IGetDeviceAuthorizationUseCase {
    execute(
        userCode: string
    ): Promise<Result<DeviceAuthorizationDetails, DeviceAuthorizationError>>;
}

export const GetDeviceAuthorizationUseCase = createAbstraction<IGetDeviceAuthorizationUseCase>(
    "OAuth/GetDeviceAuthorizationUseCase"
);

export namespace GetDeviceAuthorizationUseCase {
    export type Interface = IGetDeviceAuthorizationUseCase;
    export type Error = DeviceAuthorizationError;
    export type Details = DeviceAuthorizationDetails;
}

/** The user allows the device in the tenants they ticked, as above; its next poll gets the tokens. */
export interface IApproveDeviceAuthorizationUseCase {
    execute(
        userCode: string,
        tenants: string[]
    ): Promise<Result<DeviceAuthorizationDecision, ApproveDeviceAuthorizationError>>;
}

export const ApproveDeviceAuthorizationUseCase =
    createAbstraction<IApproveDeviceAuthorizationUseCase>(
        "OAuth/ApproveDeviceAuthorizationUseCase"
    );

export namespace ApproveDeviceAuthorizationUseCase {
    export type Interface = IApproveDeviceAuthorizationUseCase;
    export type Error = ApproveDeviceAuthorizationError;
    export type Decision = DeviceAuthorizationDecision;
}

/** The user refuses; the device's next poll gets `access_denied`. */
export interface IDenyDeviceAuthorizationUseCase {
    execute(
        userCode: string
    ): Promise<Result<DeviceAuthorizationDecision, DeviceAuthorizationError>>;
}

export const DenyDeviceAuthorizationUseCase = createAbstraction<IDenyDeviceAuthorizationUseCase>(
    "OAuth/DenyDeviceAuthorizationUseCase"
);

export namespace DenyDeviceAuthorizationUseCase {
    export type Interface = IDenyDeviceAuthorizationUseCase;
    export type Error = DeviceAuthorizationError;
    export type Decision = DeviceAuthorizationDecision;
}

/*
 * The record work the consent use cases share. Each is resolved from root's scope, where the records
 * live: the use cases enter it (`TenantScopes`) after their own checks.
 */

export interface PendingAuthorizationRequest {
    request: AuthorizationRequest;
    client: OAuthClient;
}

type LoadAuthorizationRequestError = AuthorizationRequestNotFoundError | OAuthPersistenceError;

/** A pending `/oauth/authorize` request and its client. Expired or used reads as not found. */
export interface ILoadAuthorizationRequestRepository {
    load(id: string): Promise<Result<PendingAuthorizationRequest, LoadAuthorizationRequestError>>;
}

export const LoadAuthorizationRequestRepository =
    createAbstraction<ILoadAuthorizationRequestRepository>(
        "OAuth/LoadAuthorizationRequestRepository"
    );

export namespace LoadAuthorizationRequestRepository {
    export type Interface = ILoadAuthorizationRequestRepository;
    export type Error = LoadAuthorizationRequestError;
    export type Pending = PendingAuthorizationRequest;
}

export interface PendingDeviceAuthorization {
    authorization: DeviceAuthorization;
    client: OAuthClient;
}

type LoadPendingDeviceAuthorizationError = DeviceAuthorizationNotFoundError | OAuthPersistenceError;

/** A device login still waiting for the user, by the code the user typed in any form. */
export interface ILoadPendingDeviceAuthorizationRepository {
    load(
        userCode: string
    ): Promise<Result<PendingDeviceAuthorization, LoadPendingDeviceAuthorizationError>>;
}

export const LoadPendingDeviceAuthorizationRepository =
    createAbstraction<ILoadPendingDeviceAuthorizationRepository>(
        "OAuth/LoadPendingDeviceAuthorizationRepository"
    );

export namespace LoadPendingDeviceAuthorizationRepository {
    export type Interface = ILoadPendingDeviceAuthorizationRepository;
    export type Error = LoadPendingDeviceAuthorizationError;
    export type Pending = PendingDeviceAuthorization;
}

/**
 * Stores a newly approved grant, and approves its client: a client that registered itself stops
 * lapsing once a user has said yes to it. The identity's expired grants are deleted on the way, with
 * their refresh tokens: storage has no expiry of its own everywhere, and this is when they pile up.
 * That cleanup is best effort; the new grant and its client are what matter.
 */
export interface ISaveGrantRepository {
    save(grant: Grant, client: OAuthClient): Promise<Result<void, OAuthPersistenceError>>;
}

export const SaveGrantRepository = createAbstraction<ISaveGrantRepository>(
    "OAuth/SaveGrantRepository"
);

export namespace SaveGrantRepository {
    export type Interface = ISaveGrantRepository;
}
