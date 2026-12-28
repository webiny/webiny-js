import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuSlugCheck } from "./CheckMenuSlugGateway.js";

export interface ICheckMenuSlugErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = ICheckMenuSlugErrors[keyof ICheckMenuSlugErrors];

export interface ICheckMenuSlugUseCase {
    execute(slug: string, groupId?: string): Promise<Result<MenuSlugCheck, UseCaseError>>;
}

export const CheckMenuSlugUseCase = createAbstraction<ICheckMenuSlugUseCase>(
    "NavigationMenus/CheckMenuSlugUseCase"
);

export namespace CheckMenuSlugUseCase {
    export type Interface = ICheckMenuSlugUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuSlugCheck, UseCaseError>>;
}
