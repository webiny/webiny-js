/*
 * What the API's `oauth` GraphQL queries and mutations answer with.
 */

export interface ConsentTenantDto {
    id: string;
    name: string;
}

export interface AuthorizationRequestDto {
    id: string;
    clientId: string;
    clientName: string;
    redirectHost: string;
    // The tenant Admin is open in: the one a grant would be for.
    tenant: ConsentTenantDto;
    // Every tenant the user can grant access in.
    tenants: ConsentTenantDto[];
    expiresAt: string;
}

export interface AuthorizationDecisionDto {
    // Where the browser goes next: the client's loopback address, with a code or an error.
    redirectUrl: string;
}

export interface DeviceAuthorizationDto {
    userCode: string;
    clientId: string;
    clientName: string;
    tenant: ConsentTenantDto;
    tenants: ConsentTenantDto[];
    expiresAt: string;
}

export interface DeviceAuthorizationDecisionDto {
    userCode: string;
    status: string;
}

// Where the browser is: `window.location`'s path and query.
export interface BrowserLocationDto {
    pathname: string;
    search: string;
}
