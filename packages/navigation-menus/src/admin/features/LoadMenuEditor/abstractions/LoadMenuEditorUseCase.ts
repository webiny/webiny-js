import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuEditorLoad } from "~/admin/domain/MenuEditorLoad.js";

export interface ILoadMenuEditorErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = ILoadMenuEditorErrors[keyof ILoadMenuEditorErrors];

export interface ILoadMenuEditorUseCase {
    execute(menuId: string, revision: string): Promise<Result<MenuEditorLoad, UseCaseError>>;
}

export const LoadMenuEditorUseCase = createAbstraction<ILoadMenuEditorUseCase>(
    "NavigationMenus/LoadMenuEditorUseCase"
);

export namespace LoadMenuEditorUseCase {
    export type Interface = ILoadMenuEditorUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuEditorLoad, UseCaseError>>;
}
