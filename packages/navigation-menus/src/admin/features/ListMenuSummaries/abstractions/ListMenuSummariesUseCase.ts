import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";

export interface IListMenuSummariesErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListMenuSummariesErrors[keyof IListMenuSummariesErrors];

export interface IListMenuSummariesUseCase {
    execute(): Promise<Result<MenuSummaryList, UseCaseError>>;
}

export const ListMenuSummariesUseCase = createAbstraction<IListMenuSummariesUseCase>(
    "NavigationMenus/ListMenuSummariesUseCase"
);

export namespace ListMenuSummariesUseCase {
    export type Interface = IListMenuSummariesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuSummaryList, UseCaseError>>;
}
