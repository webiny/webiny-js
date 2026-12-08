import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IdentityNotAuthenticatedError } from "~/domain/security/errors.js";
import type { NoPermissionsError } from "~/domain/security/errors.js";
import type { TenantSelectionFailedError } from "~/domain/security/errors.js";
import { AuthenticationContext } from "~/features/security/AuthenticationContext/index.js";
import type { Identity } from "~/domain/Identity.js";
import type { IRole } from "~/domain/Identity.js";
import type { ITeam } from "~/domain/Identity.js";
import type { Tenant } from "~/features/tenancy/abstractions.js";

// Use Case
export interface ILoginParams {
    idTokenProvider: AuthenticationContext.IdTokenProvider;
    logoutCallback?: AuthenticationContext.LogoutCallback;
}

export type LogInResult =
    /** The identity is set: the user is logged in. */
    | { type: "loggedIn" }
    /** The current tenant was changed, and the app reloads to log in on it. */
    | { type: "switchingTenant"; tenantId: string }
    /** The user has to pick one of these tenants. */
    | { type: "selectTenant"; tenants: Tenant[] }
    /** The user can't access any tenant. */
    | { type: "noTenantAccess" };

export interface ILogInErrors {
    /** The API: the identity provider's token wasn't accepted. */
    notAuthenticated: IdentityNotAuthenticatedError;
    /** The user can't log into the current tenant, and no other tenant could be picked. */
    tenantSelectionFailed: TenantSelectionFailedError;
    /** The identity has no permissions on the current tenant. */
    noPermissions: NoPermissionsError;
    domain: DomainError;
}

type UseCaseError = ILogInErrors[keyof ILogInErrors];

export interface ILogInUseCase {
    /**
     * Log in on the current tenant. Errors that aren't about the tenant fail the `Result`.
     */
    execute(params: ILoginParams): Promise<Result<LogInResult, UseCaseError>>;
}
export const LogInUseCase = createAbstraction<ILogInUseCase>("LogInUseCase");

export namespace LogInUseCase {
    export type Interface = ILogInUseCase;
    export type Params = ILoginParams;
    export type Error = UseCaseError;
    /** What a successful login led to. */
    export type Outcome = LogInResult;
    export type Return = Promise<Result<LogInResult, UseCaseError>>;
}

// Repository
export interface IIdentityDTO {
    id: string;
    type: string;
    displayName: string;
    roles: IRole[];
    teams: ITeam[];
    permissions: Identity.Permission[];
    currentTenant: Tenant;
    defaultTenant: Tenant;
    /** The enabled tenants in which the identity has a user record. */
    tenants?: Tenant[];
    profile: Identity.Profile;
}

/** What `security.login` returned: the identity, or the tenants the user has to log into instead. */
export type LogInStep<TIdentity> =
    /** The user is logged in on the current tenant. */
    | { step: "done"; identity: TIdentity }
    /** The user has no access to the current tenant, but has access to these. */
    | { step: "selectTenant"; tenants: Tenant[] };

export interface ILogInRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = ILogInRepositoryErrors[keyof ILogInRepositoryErrors];

export interface ILogInRepository {
    /**
     * Log in on the current tenant. A failed login fails the `Result` with the gateway's error.
     */
    login(): Promise<Result<LogInStep<Identity>, RepositoryError>>;
}

export const LogInRepository = createAbstraction<ILogInRepository>("LogInRepository");

export namespace LogInRepository {
    export type Interface = ILogInRepository;
    export type IdentityDTO = IIdentityDTO;
    export type Error = RepositoryError;
    export type Step = LogInStep<Identity>;
    export type Return = Promise<Result<LogInStep<Identity>, RepositoryError>>;
}

// Gateway
export interface ILogInGateway {
    /**
     * Run `security.login`. An error in the response, or a failed request, throws a `GatewayError`.
     */
    execute(): Promise<LogInStep<IIdentityDTO>>;
}

export const LogInGateway = createAbstraction<ILogInGateway>("LogInGateway");

export namespace LogInGateway {
    export type Interface = ILogInGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Step = LogInStep<IIdentityDTO>;
    export type Return = Promise<LogInStep<IIdentityDTO>>;
}

// Identity Mapper
export interface IIdentityMapper {
    toIdentity(dto: IIdentityDTO): Identity;
}

export const IdentityMapper = createAbstraction<IIdentityMapper>("IdentityMapper");

export namespace IdentityMapper {
    export type Interface = IIdentityMapper;
}
