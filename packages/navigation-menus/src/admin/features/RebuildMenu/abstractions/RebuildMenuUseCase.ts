import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";

export interface IRebuildMenuErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IRebuildMenuErrors[keyof IRebuildMenuErrors];

export interface IRebuildMenuUseCase {
    execute(menuId: string): Promise<Result<boolean, UseCaseError>>;
}

export const RebuildMenuUseCase = createAbstraction<IRebuildMenuUseCase>(
    "NavigationMenus/RebuildMenuUseCase"
);

export namespace RebuildMenuUseCase {
    export type Interface = IRebuildMenuUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
