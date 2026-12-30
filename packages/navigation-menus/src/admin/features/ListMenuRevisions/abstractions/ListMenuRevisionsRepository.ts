import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";

export interface IListMenuRevisionsRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IListMenuRevisionsRepositoryErrors[keyof IListMenuRevisionsRepositoryErrors];

export interface IListMenuRevisionsRepository {
    execute(menuId: string): Promise<Result<MenuRevisionItem[], RepositoryError>>;
}

export const ListMenuRevisionsRepository = createAbstraction<IListMenuRevisionsRepository>(
    "NavigationMenus/ListMenuRevisionsRepository"
);

export namespace ListMenuRevisionsRepository {
    export type Interface = IListMenuRevisionsRepository;
    export type Params = string;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuRevisionItem[], RepositoryError>>;
}
