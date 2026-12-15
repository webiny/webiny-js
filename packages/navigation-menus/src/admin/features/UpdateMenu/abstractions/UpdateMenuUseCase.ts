import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuStaleError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { UpdateMenuInput } from "./UpdateMenuGateway.js";

export interface IUpdateMenuErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IUpdateMenuErrors[keyof IUpdateMenuErrors];

export interface IUpdateMenuUseCase {
    execute(input: UpdateMenuInput): Promise<Result<MenuWriteResult, UseCaseError>>;
}

export const UpdateMenuUseCase = createAbstraction<IUpdateMenuUseCase>(
    "NavigationMenus/UpdateMenuUseCase"
);

export namespace UpdateMenuUseCase {
    export type Interface = IUpdateMenuUseCase;
    export type Params = UpdateMenuInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuWriteResult, UseCaseError>>;
}
