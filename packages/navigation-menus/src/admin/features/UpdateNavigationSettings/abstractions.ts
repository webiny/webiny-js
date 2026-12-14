import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { NavigationSettingsStaleError } from "~/admin/domain/errors.js";
import type { UpdateNavigationSettingsResult } from "~/admin/domain/settings/UpdateNavigationSettingsResult.js";

/**
 * The API replaces a whole map: `global` is the new site-wide map, a language's map replaces that
 * language's, and `null` clears it. A key that is left out is kept as stored.
 */
export interface UpdateNavigationSettingsInput {
    hash: string;
    global?: Record<string, unknown> | null;
    languages?: Record<string, Record<string, unknown> | null>;
}

export interface IUpdateNavigationSettingsGateway {
    execute(input: UpdateNavigationSettingsInput): Promise<UpdateNavigationSettingsResult>;
}

export const UpdateNavigationSettingsGateway = createAbstraction<IUpdateNavigationSettingsGateway>(
    "NavigationMenus/UpdateNavigationSettingsGateway"
);

export namespace UpdateNavigationSettingsGateway {
    export type Interface = IUpdateNavigationSettingsGateway;
    export type Params = UpdateNavigationSettingsInput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<UpdateNavigationSettingsResult>;
}

export interface IUpdateNavigationSettingsRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationSettingsStaleError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type RepositoryError =
    IUpdateNavigationSettingsRepositoryErrors[keyof IUpdateNavigationSettingsRepositoryErrors];

export interface IUpdateNavigationSettingsRepository {
    execute(
        input: UpdateNavigationSettingsInput
    ): Promise<Result<UpdateNavigationSettingsResult, RepositoryError>>;
}

export const UpdateNavigationSettingsRepository =
    createAbstraction<IUpdateNavigationSettingsRepository>(
        "NavigationMenus/UpdateNavigationSettingsRepository"
    );

export namespace UpdateNavigationSettingsRepository {
    export type Interface = IUpdateNavigationSettingsRepository;
    export type Params = UpdateNavigationSettingsInput;
    export type Error = RepositoryError;
    export type Return = Promise<Result<UpdateNavigationSettingsResult, RepositoryError>>;
}

export interface IUpdateNavigationSettingsErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationSettingsStaleError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type UseCaseError = IUpdateNavigationSettingsErrors[keyof IUpdateNavigationSettingsErrors];

export interface IUpdateNavigationSettingsUseCase {
    execute(
        input: UpdateNavigationSettingsInput
    ): Promise<Result<UpdateNavigationSettingsResult, UseCaseError>>;
}

export const UpdateNavigationSettingsUseCase = createAbstraction<IUpdateNavigationSettingsUseCase>(
    "NavigationMenus/UpdateNavigationSettingsUseCase"
);

export namespace UpdateNavigationSettingsUseCase {
    export type Interface = IUpdateNavigationSettingsUseCase;
    export type Params = UpdateNavigationSettingsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<UpdateNavigationSettingsResult, UseCaseError>>;
}
