import { BaseError } from "@webiny/feature/admin";
import {
    AUTHORIZATION_REQUEST_NOT_FOUND,
    DEVICE_AUTHORIZATION_NOT_FOUND,
    NO_TENANT_ACCESS,
    type AuthorizationRequestNotFoundData,
    type DeviceAuthorizationNotFoundData,
    type NoTenantAccessData
} from "~/shared/errors.js";

/*
 * Admin's side of the errors the API returns (`src/api/domain/errors.ts`). Both take their codes and
 * data shapes from `src/shared/errors.ts`. An error the API returns arrives as a `DomainError` with
 * one of these codes: the classes describe its type, and `error.is(code)` recognizes it.
 */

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

export class NoTenantAccessError extends BaseError<NoTenantAccessData> {
    override readonly code = NO_TENANT_ACCESS;

    constructor(tenant: string) {
        super({
            message: "You have no access in this tenant, so there is nothing to grant.",
            data: { tenant }
        });
    }
}

// Admin's own: nothing was kept for after the sign-in, or what was kept is too old to use.
export class PendingConsentLinkNotFoundError extends BaseError {
    override readonly code = "OAuth/PendingConsentLink/NotFound" as const;

    constructor() {
        super({ message: "No sign-in request is waiting to be shown after the sign-in." });
    }
}
