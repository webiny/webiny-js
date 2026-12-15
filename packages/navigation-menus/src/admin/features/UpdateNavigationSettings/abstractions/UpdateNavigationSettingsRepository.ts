import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { NavigationSettingsStaleError } from "~/admin/domain/errors.js";
import type { UpdateNavigationSettingsResult } from "~/admin/domain/settings/UpdateNavigationSettingsResult.js";
import type { UpdateNavigationSettingsInput } from "./UpdateNavigationSettingsGateway.js";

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
