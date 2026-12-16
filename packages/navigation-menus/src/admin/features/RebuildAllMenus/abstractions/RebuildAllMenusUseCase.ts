import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";

export interface IRebuildAllMenusErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IRebuildAllMenusErrors[keyof IRebuildAllMenusErrors];

export interface IRebuildAllMenusUseCase {
    execute(): Promise<Result<void, UseCaseError>>;
}

export const RebuildAllMenusUseCase = createAbstraction<IRebuildAllMenusUseCase>(
    "NavigationMenus/RebuildAllMenusUseCase"
);

export namespace RebuildAllMenusUseCase {
    export type Interface = IRebuildAllMenusUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
