import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";

export interface IListMenuRevisionsGateway {
    execute(menuId: string): Promise<MenuRevisionItem[] | null>;
}

export const ListMenuRevisionsGateway = createAbstraction<IListMenuRevisionsGateway>(
    "NavigationMenus/ListMenuRevisionsGateway"
);

export namespace ListMenuRevisionsGateway {
    export type Interface = IListMenuRevisionsGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuRevisionItem[] | null>;
}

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
