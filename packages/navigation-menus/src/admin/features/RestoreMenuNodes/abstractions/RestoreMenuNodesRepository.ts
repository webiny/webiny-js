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

export interface IRestoreMenuNodesRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IRestoreMenuNodesRepositoryErrors[keyof IRestoreMenuNodesRepositoryErrors];

export interface IRestoreMenuNodesRepository {
    execute(input: RestoreMenuNodesInput): Promise<Result<MenuWriteResult, RepositoryError>>;
}

export const RestoreMenuNodesRepository = createAbstraction<IRestoreMenuNodesRepository>(
    "NavigationMenus/RestoreMenuNodesRepository"
);

export namespace RestoreMenuNodesRepository {
    export type Interface = IRestoreMenuNodesRepository;
    export type Params = RestoreMenuNodesInput;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuWriteResult, RepositoryError>>;
}
