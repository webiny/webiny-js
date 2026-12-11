import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ConnectionDto, ConnectionEndpointDto } from "~/api/domain/types.js";
import type { Grant } from "~/api/domain/Grant.js";
import type { GrantLastUses } from "~/api/domain/GrantLastUses.js";
import type { ConnectionNotFoundError } from "~/api/domain/errors.js";
import type { ConnectionsNotAuthorizedError } from "~/api/domain/errors.js";
import type { IssuerUnknownError } from "~/api/domain/errors.js";
import type { OAuthClientNotAllowedError } from "~/api/domain/errors.js";
import type { OAuthNotAuthenticatedError } from "~/api/domain/errors.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { GrantTenantRemoval } from "~/api/features/revocation/abstractions.js";
import type { OAuthIssuer } from "~/api/features/issuer/abstractions.js";

/*
 * Connections are managed by a person signed in to Admin: a request made with a Webiny access token
 * is refused, so an app can't list or end the user's other connections.
 */
export interface IConnectionsErrors {
    notAuthenticated: OAuthNotAuthenticatedError;
    clientNotAllowed: OAuthClientNotAllowedError;
    persistence: OAuthPersistenceError;
}

type ConnectionsError = IConnectionsErrors[keyof IConnectionsErrors];

export interface IRevokeConnectionErrors extends IConnectionsErrors {
    notFound: ConnectionNotFoundError;
}

type RevokeConnectionError = IRevokeConnectionErrors[keyof IRevokeConnectionErrors];

export interface ITenantConnectionsErrors extends IConnectionsErrors {
    notAuthorized: ConnectionsNotAuthorizedError;
}

type TenantConnectionsError = ITenantConnectionsErrors[keyof ITenantConnectionsErrors];

export interface IRevokeTenantConnectionErrors extends ITenantConnectionsErrors {
    notFound: ConnectionNotFoundError;
}

type RevokeTenantConnectionError =
    IRevokeTenantConnectionErrors[keyof IRevokeTenantConnectionErrors];

/** What revoking a connection in one tenant did: it still covers others, or it ended. */
export interface ConnectionRevocationDto {
    id: string;
    result: GrantTenantRemoval;
}

// Mine

/** The signed-in user's own active connections, in every tenant, newest first. */
export interface IListMyConnectionsUseCase {
    execute(): Promise<Result<ConnectionDto[], ConnectionsError>>;
}

export const ListMyConnectionsUseCase = createAbstraction<IListMyConnectionsUseCase>(
    "OAuth/ListMyConnectionsUseCase"
);

export namespace ListMyConnectionsUseCase {
    export type Interface = IListMyConnectionsUseCase;
    export type Error = ConnectionsError;
}

/** Ends one of the signed-in user's own connections, in every tenant it covers. */
export interface IRevokeMyConnectionUseCase {
    execute(id: string): Promise<Result<ConnectionRevocationDto, RevokeConnectionError>>;
}

export const RevokeMyConnectionUseCase = createAbstraction<IRevokeMyConnectionUseCase>(
    "OAuth/RevokeMyConnectionUseCase"
);

export namespace RevokeMyConnectionUseCase {
    export type Interface = IRevokeMyConnectionUseCase;
    export type Error = RevokeConnectionError;
}

// The tenant's

/**
 * Every active connection covering the tenant Admin is in, any user's, newest first. Needs the
 * `oauth.connection` permission (read) there.
 */
export interface IListTenantConnectionsUseCase {
    execute(): Promise<Result<ConnectionDto[], TenantConnectionsError>>;
}

export const ListTenantConnectionsUseCase = createAbstraction<IListTenantConnectionsUseCase>(
    "OAuth/ListTenantConnectionsUseCase"
);

export namespace ListTenantConnectionsUseCase {
    export type Interface = IListTenantConnectionsUseCase;
    export type Error = TenantConnectionsError;
}

/**
 * Takes the tenant Admin is in off a connection: an admin of one tenant can't end the user's access
 * in another. A connection left with no tenant ends. Needs the `oauth.connection` permission
 * (delete) there.
 */
export interface IRevokeTenantConnectionUseCase {
    execute(id: string): Promise<Result<ConnectionRevocationDto, RevokeTenantConnectionError>>;
}

export const RevokeTenantConnectionUseCase = createAbstraction<IRevokeTenantConnectionUseCase>(
    "OAuth/RevokeTenantConnectionUseCase"
);

export namespace RevokeTenantConnectionUseCase {
    export type Interface = IRevokeTenantConnectionUseCase;
    export type Error = RevokeTenantConnectionError;
}

// Endpoints

export interface IListConnectionEndpointsErrors extends IConnectionsErrors {
    issuerUnknown: IssuerUnknownError;
}

type ListConnectionEndpointsError =
    IListConnectionEndpointsErrors[keyof IListConnectionEndpointsErrors];

/**
 * The addresses apps connect to with a Webiny login, other than the API itself: the resources other
 * features register (`OAuthResource`), such as the MCP endpoint while MCP is on.
 */
export interface IListConnectionEndpointsUseCase {
    execute(
        request: OAuthIssuer.Request
    ): Promise<Result<ConnectionEndpointDto[], ListConnectionEndpointsError>>;
}

export const ListConnectionEndpointsUseCase = createAbstraction<IListConnectionEndpointsUseCase>(
    "OAuth/ListConnectionEndpointsUseCase"
);

export namespace ListConnectionEndpointsUseCase {
    export type Interface = IListConnectionEndpointsUseCase;
    export type Error = ListConnectionEndpointsError;
}

/**
 * Grants as connections: active ones only, named with their tenants, newest first. `lastUses` is
 * read by the use case (`ListGrantsLastUseUseCase`).
 */
export interface IConnectionsRepository {
    describe(
        grants: Grant[],
        lastUses: GrantLastUses
    ): Promise<Result<ConnectionDto[], OAuthPersistenceError>>;
}

export const ConnectionsRepository = createAbstraction<IConnectionsRepository>(
    "OAuth/ConnectionsRepository"
);

export namespace ConnectionsRepository {
    export type Interface = IConnectionsRepository;
}
