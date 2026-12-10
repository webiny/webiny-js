/*
 * The contract between the API and Admin for the OAuth errors both sides know. The API returns
 * these errors; Admin receives them unchanged as a `DomainError` with the same code and data, and
 * recognizes them with `error.is(code)`. Each side's error class takes its code and data shape from
 * here, so the two can't drift apart.
 *
 * Nothing here may import from `api/` or `admin/`.
 */

export const AUTHORIZATION_REQUEST_NOT_FOUND = "OAuth/AuthorizationRequest/NotFound" as const;

export interface AuthorizationRequestNotFoundData {
    id: string;
}

export const DEVICE_AUTHORIZATION_NOT_FOUND = "OAuth/DeviceAuthorization/NotFound" as const;

export interface DeviceAuthorizationNotFoundData {
    userCode: string;
}

export const NO_TENANT_ACCESS = "OAuth/Tenant/NoAccess" as const;

export interface NoTenantAccessData {
    tenant: string;
}
