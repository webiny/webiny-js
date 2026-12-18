import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { DeviceAuthorization } from "~/admin/domain/DeviceAuthorization.js";
import type { DeviceAuthorizationNotFoundError } from "~/admin/domain/errors.js";
import type { NoTenantAccessError } from "~/admin/domain/errors.js";
import type { DeviceAuthorizationDecisionDto } from "~/admin/domain/types.js";
import type { DeviceAuthorizationDto } from "~/admin/domain/types.js";

// Gateway

export interface IDeviceAuthorizationGateway {
    // `null` when the API answers with no login and no error.
    get(userCode: string): Promise<DeviceAuthorizationDto | null>;
    approve(userCode: string, tenants: string[]): Promise<DeviceAuthorizationDecisionDto>;
    deny(userCode: string): Promise<DeviceAuthorizationDecisionDto>;
}

export const DeviceAuthorizationGateway = createAbstraction<IDeviceAuthorizationGateway>(
    "OAuth/DeviceAuthorizationGateway"
);

export namespace DeviceAuthorizationGateway {
    export type Interface = IDeviceAuthorizationGateway;
    // Thrown, never returned: the use cases turn it into a failed `Result`.
    export type Error = GatewayError;
}

// Get

export interface IGetDeviceAuthorizationErrors {
    notFound: DeviceAuthorizationNotFoundError;
    domain: DomainError;
}

type GetError = IGetDeviceAuthorizationErrors[keyof IGetDeviceAuthorizationErrors];

// Finds the login waiting for a code, typed in any form (`bdfg-hjkl`, `BDFGHJKL`).
export interface IGetDeviceAuthorizationUseCase {
    execute(userCode: string): Promise<Result<DeviceAuthorization, GetError>>;
}

export const GetDeviceAuthorizationUseCase = createAbstraction<IGetDeviceAuthorizationUseCase>(
    "OAuth/GetDeviceAuthorizationUseCase"
);

export namespace GetDeviceAuthorizationUseCase {
    export type Interface = IGetDeviceAuthorizationUseCase;
    export type Error = GetError;
    export type Return = Promise<Result<DeviceAuthorization, GetError>>;
}

// Approve and deny

export interface IAnswerDeviceAuthorizationErrors {
    notFound: DeviceAuthorizationNotFoundError;
    noTenantAccess: NoTenantAccessError;
    domain: DomainError;
}

type AnswerError = IAnswerDeviceAuthorizationErrors[keyof IAnswerDeviceAuthorizationErrors];

// Approves the login for the tenants the person ticked. The device picks up its tokens on its own.
export interface IApproveDeviceAuthorizationUseCase {
    execute(
        userCode: string,
        tenants: string[]
    ): Promise<Result<DeviceAuthorizationDecisionDto, AnswerError>>;
}

export const ApproveDeviceAuthorizationUseCase =
    createAbstraction<IApproveDeviceAuthorizationUseCase>(
        "OAuth/ApproveDeviceAuthorizationUseCase"
    );

export namespace ApproveDeviceAuthorizationUseCase {
    export type Interface = IApproveDeviceAuthorizationUseCase;
    export type Error = AnswerError;
    export type Return = Promise<Result<DeviceAuthorizationDecisionDto, AnswerError>>;
}

// Denies the login; the device stops waiting with `access_denied`.
export interface IDenyDeviceAuthorizationUseCase {
    execute(userCode: string): Promise<Result<DeviceAuthorizationDecisionDto, AnswerError>>;
}

export const DenyDeviceAuthorizationUseCase = createAbstraction<IDenyDeviceAuthorizationUseCase>(
    "OAuth/DenyDeviceAuthorizationUseCase"
);

export namespace DenyDeviceAuthorizationUseCase {
    export type Interface = IDenyDeviceAuthorizationUseCase;
    export type Error = AnswerError;
    export type Return = Promise<Result<DeviceAuthorizationDecisionDto, AnswerError>>;
}
