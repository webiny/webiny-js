import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { NavigationSettingsStaleError } from "~/admin/domain/errors.js";
import type { UpdateNavigationSettingsResult } from "~/admin/domain/settings/UpdateNavigationSettingsResult.js";
import type { UpdateNavigationSettingsInput } from "./UpdateNavigationSettingsGateway.js";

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
