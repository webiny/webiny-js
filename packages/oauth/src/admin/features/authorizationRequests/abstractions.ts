import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AuthorizationRequest } from "~/admin/domain/AuthorizationRequest.js";
import type { ConsentClient } from "~/admin/domain/ConsentClient.js";
import type { AuthorizationRequestNotFoundError } from "~/admin/domain/errors.js";
import type { NoTenantAccessError } from "~/admin/domain/errors.js";
import type { AuthorizationDecisionDto } from "~/admin/domain/types.js";
import type { AuthorizationRequestDto } from "~/admin/domain/types.js";
import type { ConsentClientDto } from "~/admin/domain/types.js";

// Gateway

export interface IAuthorizationRequestGateway {
    // `null` when the API answers with no request and no error.
    get(id: string): Promise<AuthorizationRequestDto | null>;
    // Who is asking, with no sign-in needed. `null` like `get`.
    getClient(id: string): Promise<ConsentClientDto | null>;
    approve(id: string, tenants: string[]): Promise<AuthorizationDecisionDto>;
    deny(id: string): Promise<AuthorizationDecisionDto>;
}

export const AuthorizationRequestGateway = createAbstraction<IAuthorizationRequestGateway>(
    "OAuth/AuthorizationRequestGateway"
);

export namespace AuthorizationRequestGateway {
    export type Interface = IAuthorizationRequestGateway;
    // Thrown, never returned: the use cases turn it into a failed `Result`.
    export type Error = GatewayError;
}

// Get

export interface IGetAuthorizationRequestErrors {
    notFound: AuthorizationRequestNotFoundError;
    domain: DomainError;
}

type GetError = IGetAuthorizationRequestErrors[keyof IGetAuthorizationRequestErrors];

export interface IGetAuthorizationRequestUseCase {
    execute(id: string): Promise<Result<AuthorizationRequest, GetError>>;
}

export const GetAuthorizationRequestUseCase = createAbstraction<IGetAuthorizationRequestUseCase>(
    "OAuth/GetAuthorizationRequestUseCase"
);

export namespace GetAuthorizationRequestUseCase {
    export type Interface = IGetAuthorizationRequestUseCase;
    export type Error = GetError;
    export type Return = Promise<Result<AuthorizationRequest, GetError>>;
}

// Get the client

export interface IGetAuthorizationRequestClientErrors {
    notFound: AuthorizationRequestNotFoundError;
    domain: DomainError;
}

type GetClientError =
    IGetAuthorizationRequestClientErrors[keyof IGetAuthorizationRequestClientErrors];

/**
 * The app behind a pending request, for the sign-in screen: the API names it to anyone holding the
 * request id, before the sign-in, and tells nothing else about the request.
 */
export interface IGetAuthorizationRequestClientUseCase {
    execute(id: string): Promise<Result<ConsentClient, GetClientError>>;
}

export const GetAuthorizationRequestClientUseCase =
    createAbstraction<IGetAuthorizationRequestClientUseCase>(
        "OAuth/GetAuthorizationRequestClientUseCase"
    );

export namespace GetAuthorizationRequestClientUseCase {
    export type Interface = IGetAuthorizationRequestClientUseCase;
    export type Error = GetClientError;
    export type Return = Promise<Result<ConsentClient, GetClientError>>;
}

// Approve and deny

export interface IAnswerAuthorizationRequestErrors {
    notFound: AuthorizationRequestNotFoundError;
    noTenantAccess: NoTenantAccessError;
    domain: DomainError;
}

type AnswerError = IAnswerAuthorizationRequestErrors[keyof IAnswerAuthorizationRequestErrors];

/**
 * Approves the request for the tenants the person ticked, then sends the browser back to the client
 * with a code. On success the page unloads.
 */
export interface IApproveAuthorizationRequestUseCase {
    execute(id: string, tenants: string[]): Promise<Result<AuthorizationDecisionDto, AnswerError>>;
}

export const ApproveAuthorizationRequestUseCase =
    createAbstraction<IApproveAuthorizationRequestUseCase>(
        "OAuth/ApproveAuthorizationRequestUseCase"
    );

export namespace ApproveAuthorizationRequestUseCase {
    export type Interface = IApproveAuthorizationRequestUseCase;
    export type Error = AnswerError;
    export type Return = Promise<Result<AuthorizationDecisionDto, AnswerError>>;
}

/**
 * Denies the request, then sends the browser back to the client with `access_denied`. On success
 * the page unloads.
 */
export interface IDenyAuthorizationRequestUseCase {
    execute(id: string): Promise<Result<AuthorizationDecisionDto, AnswerError>>;
}

export const DenyAuthorizationRequestUseCase = createAbstraction<IDenyAuthorizationRequestUseCase>(
    "OAuth/DenyAuthorizationRequestUseCase"
);

export namespace DenyAuthorizationRequestUseCase {
    export type Interface = IDenyAuthorizationRequestUseCase;
    export type Error = AnswerError;
    export type Return = Promise<Result<AuthorizationDecisionDto, AnswerError>>;
}
