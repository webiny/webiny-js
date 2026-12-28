import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuStaleError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";

export interface IUnpublishMenuRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IUnpublishMenuRepositoryErrors[keyof IUnpublishMenuRepositoryErrors];

export interface IUnpublishMenuRepository {
    execute(
        menuId: string,
        token: MenuEditToken
    ): Promise<Result<MenuWriteResult, RepositoryError>>;
}

export const UnpublishMenuRepository = createAbstraction<IUnpublishMenuRepository>(
    "NavigationMenus/UnpublishMenuRepository"
);

export namespace UnpublishMenuRepository {
    export type Interface = IUnpublishMenuRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuWriteResult, RepositoryError>>;
}
