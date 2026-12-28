import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuStaleError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { RestoreMenuNodesInput } from "./RestoreMenuNodesGateway.js";

export interface IRestoreMenuNodesErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IRestoreMenuNodesErrors[keyof IRestoreMenuNodesErrors];

export interface IRestoreMenuNodesUseCase {
    execute(input: RestoreMenuNodesInput): Promise<Result<MenuWriteResult, UseCaseError>>;
}

export const RestoreMenuNodesUseCase = createAbstraction<IRestoreMenuNodesUseCase>(
    "NavigationMenus/RestoreMenuNodesUseCase"
);

export namespace RestoreMenuNodesUseCase {
    export type Interface = IRestoreMenuNodesUseCase;
    export type Params = RestoreMenuNodesInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuWriteResult, UseCaseError>>;
}
