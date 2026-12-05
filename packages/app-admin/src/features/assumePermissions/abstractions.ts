import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AssumedPermissionsGrantNothingError } from "~/domain/assumePermissions/errors.js";

/**
 * The role or team whose permissions to assume. `name` is carried alongside the id purely so the
 * banner can say whose permissions are in effect without a second query.
 */
export interface IAssumePermissionsTarget {
    type: "role" | "team";
    id: string;
    name: string;
}

/**
 * The assumed permissions as stored. `startedBy` is the id of the identity that started it: the
 * selection outlives a reload by design, so it is also there for whoever signs in next on this
 * browser, and the id is how their login tells it isn't theirs.
 */
export interface IAssumedPermissions extends IAssumePermissionsTarget {
    startedBy: string;
    /*
     * The Admin path the preview was started from, such as the role form. Exiting goes back
     * there. Absent when the preview was started from somewhere with nothing to return to.
     */
    returnTo?: string;
}

export interface IAssumePermissionsContext {
    get(): IAssumedPermissions | null;
    set(value: IAssumedPermissions | null): void;
}

export const AssumePermissionsContext = createAbstraction<IAssumePermissionsContext>(
    "AssumePermissionsContext"
);

export namespace AssumePermissionsContext {
    export type Interface = IAssumePermissionsContext;
    export type Value = IAssumedPermissions;
}

export interface IAssumePermissionsOptions {
    /*
     * Where exiting should return to. Only taken when no preview is running yet: switching from one
     * role to the next keeps the place the first preview started from.
     */
    returnTo?: string;
}

export interface IAssumePermissionsErrors {
    grantsNothing: AssumedPermissionsGrantNothingError;
    domain: DomainError;
}

type AssumePermissionsError = IAssumePermissionsErrors[keyof IAssumePermissionsErrors];

export interface IAssumePermissionsUseCase {
    /**
     * Store the target, and verify with a login that it grants something. On failure the
     * previous selection is put back.
     */
    execute(
        target: IAssumePermissionsTarget | null,
        options?: IAssumePermissionsOptions
    ): Promise<Result<void, AssumePermissionsError>>;
}

export const AssumePermissionsUseCase = createAbstraction<IAssumePermissionsUseCase>(
    "AssumePermissionsUseCase"
);

export namespace AssumePermissionsUseCase {
    export type Interface = IAssumePermissionsUseCase;
    export type Target = IAssumePermissionsTarget;
    export type Options = IAssumePermissionsOptions;
    export type Error = AssumePermissionsError;
    export type Return = Promise<Result<void, AssumePermissionsError>>;
}

export interface IAssumableTargetsDto {
    roles: Array<{ id: string; name: string }>;
    teams: Array<{ id: string; name: string }>;
}

/**
 * Fetches the roles and teams on offer AS THE SIGNED-IN USER, never as the role being previewed.
 * Every other request carries the assume-permissions header while a preview is active, and the
 * previewed role usually cannot list roles, so without the opt-out the header control would come
 * up empty exactly when someone is trying to switch from one role to the next.
 */
export interface IListAssumableTargetsGateway {
    execute(params: { includeTeams: boolean }): Promise<IAssumableTargetsDto>;
}

export const ListAssumableTargetsGateway = createAbstraction<IListAssumableTargetsGateway>(
    "ListAssumableTargetsGateway"
);

export namespace ListAssumableTargetsGateway {
    export type Interface = IListAssumableTargetsGateway;
    export type Dto = IAssumableTargetsDto;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IAssumableTargetsDto>;
}

export interface IListAssumableTargetsParams {
    includeTeams: boolean;
}

export interface IAssumableTargets {
    roles: IAssumePermissionsTarget[];
    teams: IAssumePermissionsTarget[];
}

export interface IListAssumableTargetsErrors {
    domain: DomainError;
}

type ListAssumableTargetsError = IListAssumableTargetsErrors[keyof IListAssumableTargetsErrors];

export interface IListAssumableTargetsUseCase {
    execute(
        params: IListAssumableTargetsParams
    ): Promise<Result<IAssumableTargets, ListAssumableTargetsError>>;
}

export const ListAssumableTargetsUseCase = createAbstraction<IListAssumableTargetsUseCase>(
    "ListAssumableTargetsUseCase"
);

export namespace ListAssumableTargetsUseCase {
    export type Interface = IListAssumableTargetsUseCase;
    export type Target = IAssumePermissionsTarget;
    export type Params = IListAssumableTargetsParams;
    export type Error = ListAssumableTargetsError;
    export type Return = Promise<Result<IAssumableTargets, ListAssumableTargetsError>>;
}
