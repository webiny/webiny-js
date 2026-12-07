import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuPersistenceError
} from "~/admin/domain/errors.js";
import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";

// Gateway

export interface IListMenuSummariesGateway {
    execute(): Promise<MenuSummaryList>;
}

export const ListMenuSummariesGateway = createAbstraction<IListMenuSummariesGateway>(
    "NavigationMenus/ListMenuSummariesGateway"
);

export namespace ListMenuSummariesGateway {
    export type Interface = IListMenuSummariesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuSummaryList>;
}

// Repository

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

// Use Case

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
