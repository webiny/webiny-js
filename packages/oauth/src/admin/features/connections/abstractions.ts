import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Connection } from "~/admin/domain/Connection.js";
import type { ConnectionDto } from "~/admin/domain/types.js";
import type { ConnectionEndpointDto } from "~/admin/domain/types.js";
import type { ConnectionRevocationDto } from "~/admin/domain/types.js";

// Gateway

export interface IConnectionsGateway {
    listMine(): Promise<ConnectionDto[]>;
    revokeMine(id: string): Promise<ConnectionRevocationDto>;
    listTenant(): Promise<ConnectionDto[]>;
    revokeTenant(id: string): Promise<ConnectionRevocationDto>;
    listEndpoints(): Promise<ConnectionEndpointDto[]>;
}

export const ConnectionsGateway = createAbstraction<IConnectionsGateway>(
    "OAuth/ConnectionsGateway"
);

export namespace ConnectionsGateway {
    export type Interface = IConnectionsGateway;
    // Thrown, never returned: the use cases turn it into a failed `Result`.
    export type Error = GatewayError;
}

export interface IConnectionsErrors {
    domain: DomainError;
}

type ConnectionsError = IConnectionsErrors[keyof IConnectionsErrors];

type ListReturn = Promise<Result<Connection[], ConnectionsError>>;
type RevokeReturn = Promise<Result<ConnectionRevocationDto, ConnectionsError>>;

// Mine

/** The signed-in user's own connections, in every tenant, newest first. */
export interface IListMyConnectionsUseCase {
    execute(): ListReturn;
}

export const ListMyConnectionsUseCase = createAbstraction<IListMyConnectionsUseCase>(
    "OAuth/ListMyConnectionsUseCase"
);

export namespace ListMyConnectionsUseCase {
    export type Interface = IListMyConnectionsUseCase;
    export type Error = ConnectionsError;
    export type Return = ListReturn;
}

/** Ends one of the user's own connections, in every tenant it covers. */
export interface IRevokeMyConnectionUseCase {
    execute(id: string): RevokeReturn;
}

export const RevokeMyConnectionUseCase = createAbstraction<IRevokeMyConnectionUseCase>(
    "OAuth/RevokeMyConnectionUseCase"
);

export namespace RevokeMyConnectionUseCase {
    export type Interface = IRevokeMyConnectionUseCase;
    export type Error = ConnectionsError;
    export type Return = RevokeReturn;
}

// The tenant's

/** Every connection covering the tenant Admin is in, any user's. Needs `oauth.connection`. */
export interface IListTenantConnectionsUseCase {
    execute(): ListReturn;
}

export const ListTenantConnectionsUseCase = createAbstraction<IListTenantConnectionsUseCase>(
    "OAuth/ListTenantConnectionsUseCase"
);

export namespace ListTenantConnectionsUseCase {
    export type Interface = IListTenantConnectionsUseCase;
    export type Error = ConnectionsError;
    export type Return = ListReturn;
}

/** Takes the tenant Admin is in off a connection; one left with no tenant ends. */
export interface IRevokeTenantConnectionUseCase {
    execute(id: string): RevokeReturn;
}

export const RevokeTenantConnectionUseCase = createAbstraction<IRevokeTenantConnectionUseCase>(
    "OAuth/RevokeTenantConnectionUseCase"
);

export namespace RevokeTenantConnectionUseCase {
    export type Interface = IRevokeTenantConnectionUseCase;
    export type Error = ConnectionsError;
    export type Return = RevokeReturn;
}

// Endpoints

/** The addresses apps connect to, such as the MCP endpoint while MCP is on. */
export interface IListConnectionEndpointsUseCase {
    execute(): Promise<Result<ConnectionEndpointDto[], ConnectionsError>>;
}

export const ListConnectionEndpointsUseCase = createAbstraction<IListConnectionEndpointsUseCase>(
    "OAuth/ListConnectionEndpointsUseCase"
);

export namespace ListConnectionEndpointsUseCase {
    export type Interface = IListConnectionEndpointsUseCase;
    export type Error = ConnectionsError;
}
