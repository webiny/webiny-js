/*
 * What the API's `oauth` GraphQL queries and mutations answer with.
 */

export interface ConsentTenantDto {
    id: string;
    name: string;
}

// How the API knows the app: it registered itself, or it's named by its metadata document's URL.
export type ConsentClientRegistration = "dynamic" | "metadataDocument";

/** Who is asking for access. */
export interface ConsentClientDto {
    clientId: string;
    clientName: string;
    clientRegistration: ConsentClientRegistration;
    clientLogoUri: string | null;
    clientUri: string | null;
}

export interface AuthorizationRequestDto extends ConsentClientDto {
    id: string;
    redirectHost: string;
    // The tenant Admin is open in: the one a grant would be for.
    tenant: ConsentTenantDto;
    // Every tenant the user can grant access in.
    tenants: ConsentTenantDto[];
    expiresAt: string;
}

export interface AuthorizationDecisionDto {
    // Where the browser goes next: the client's redirect URI, with a code or an error.
    redirectUrl: string;
}

export interface DeviceAuthorizationDto extends ConsentClientDto {
    userCode: string;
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
