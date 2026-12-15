import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";

export interface IListMenuSummariesRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IListMenuSummariesRepositoryErrors[keyof IListMenuSummariesRepositoryErrors];

export interface IListMenuSummariesRepository {
    execute(): Promise<Result<MenuSummaryList, RepositoryError>>;
}

export const ListMenuSummariesRepository = createAbstraction<IListMenuSummariesRepository>(
    "NavigationMenus/ListMenuSummariesRepository"
);

export namespace ListMenuSummariesRepository {
    export type Interface = IListMenuSummariesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuSummaryList, RepositoryError>>;
}
