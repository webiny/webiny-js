import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuEditorLoad } from "~/admin/domain/MenuEditorLoad.js";

export interface ILoadMenuEditorRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = ILoadMenuEditorRepositoryErrors[keyof ILoadMenuEditorRepositoryErrors];

export interface ILoadMenuEditorRepository {
    execute(menuId: string, revision: string): Promise<Result<MenuEditorLoad, RepositoryError>>;
}

export const LoadMenuEditorRepository = createAbstraction<ILoadMenuEditorRepository>(
    "NavigationMenus/LoadMenuEditorRepository"
);

export namespace LoadMenuEditorRepository {
    export type Interface = ILoadMenuEditorRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuEditorLoad, RepositoryError>>;
}
