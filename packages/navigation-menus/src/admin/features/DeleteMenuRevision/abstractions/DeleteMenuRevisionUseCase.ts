import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuPublishedRevisionDeleteError } from "~/admin/domain/errors.js";

export interface IDeleteMenuRevisionErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    publishedRevisionDelete: NavigationMenuPublishedRevisionDeleteError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IDeleteMenuRevisionErrors[keyof IDeleteMenuRevisionErrors];

export interface IDeleteMenuRevisionUseCase {
    execute(revisionId: string): Promise<Result<boolean, UseCaseError>>;
}

export const DeleteMenuRevisionUseCase = createAbstraction<IDeleteMenuRevisionUseCase>(
    "NavigationMenus/DeleteMenuRevisionUseCase"
);

export namespace DeleteMenuRevisionUseCase {
    export type Interface = IDeleteMenuRevisionUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
