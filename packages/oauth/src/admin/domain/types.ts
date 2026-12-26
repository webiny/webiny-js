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

/** A connection: one app acting for its user in the tenants it still covers. */
export interface ConnectionDto {
    id: string;
    clientId: string;
    clientName: string;
    // The host the app sends the user back to, `null` for a device login.
    redirectHost: string | null;
    user: {
        id: string;
        displayName: string;
        email: string | null;
    };
    tenants: ConsentTenantDto[];
    createdAt: string;
    lastUsedAt: string | null;
    expiresAt: string;
}

/** An address apps connect to with a Webiny login, such as the MCP endpoint. */
export interface ConnectionEndpointDto {
    name: string;
    url: string;
}

/** What revoking did: "revoked" ended the connection, "removed" took one tenant off it. */
export interface ConnectionRevocationDto {
    id: string;
    result: "revoked" | "removed";
}

/** What the sign-in screen says while someone signs in to reach a kept page. */
export interface SignInLinkNoticeDto {
    title: string;
    description: string;
}

/** A page Admin keeps through the sign-in: exactly `path`, or, ending with `/`, every path under it. */
export interface SignInLinkPathDto {
    path: string;
    notice: SignInLinkNoticeDto;
}
