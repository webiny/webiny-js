import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";

export interface IListMenuRevisionsErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListMenuRevisionsErrors[keyof IListMenuRevisionsErrors];

export interface IListMenuRevisionsUseCase {
    execute(menuId: string): Promise<Result<MenuRevisionItem[], UseCaseError>>;
}

export const ListMenuRevisionsUseCase = createAbstraction<IListMenuRevisionsUseCase>(
    "NavigationMenus/ListMenuRevisionsUseCase"
);

export namespace ListMenuRevisionsUseCase {
    export type Interface = IListMenuRevisionsUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuRevisionItem[], UseCaseError>>;
}
