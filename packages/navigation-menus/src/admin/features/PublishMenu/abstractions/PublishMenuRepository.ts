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

export interface IPublishMenuRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IPublishMenuRepositoryErrors[keyof IPublishMenuRepositoryErrors];

export interface IPublishMenuRepository {
    execute(
        revisionId: string,
        token: MenuEditToken
    ): Promise<Result<MenuWriteResult, RepositoryError>>;
}

export const PublishMenuRepository = createAbstraction<IPublishMenuRepository>(
    "NavigationMenus/PublishMenuRepository"
);

export namespace PublishMenuRepository {
    export type Interface = IPublishMenuRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuWriteResult, RepositoryError>>;
}
