import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuHasCopiesError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";

export interface IDeleteMenuErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    hasCopies: NavigationMenuHasCopiesError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IDeleteMenuErrors[keyof IDeleteMenuErrors];

export interface IDeleteMenuUseCase {
    execute(menuId: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteMenuUseCase = createAbstraction<IDeleteMenuUseCase>(
    "NavigationMenus/DeleteMenuUseCase"
);

export namespace DeleteMenuUseCase {
    export type Interface = IDeleteMenuUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
