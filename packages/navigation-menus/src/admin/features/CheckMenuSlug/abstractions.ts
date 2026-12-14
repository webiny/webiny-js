import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";

export interface MenuSlugCheck {
    available: boolean;
    takenByTitle: string | null;
}

export interface ICheckMenuSlugGateway {
    execute(slug: string, groupId?: string): Promise<MenuSlugCheck>;
}

export const CheckMenuSlugGateway = createAbstraction<ICheckMenuSlugGateway>(
    "NavigationMenus/CheckMenuSlugGateway"
);

export namespace CheckMenuSlugGateway {
    export type Interface = ICheckMenuSlugGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuSlugCheck>;
}

export interface ICheckMenuSlugRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = ICheckMenuSlugRepositoryErrors[keyof ICheckMenuSlugRepositoryErrors];

export interface ICheckMenuSlugRepository {
    execute(slug: string, groupId?: string): Promise<Result<MenuSlugCheck, RepositoryError>>;
}

export const CheckMenuSlugRepository = createAbstraction<ICheckMenuSlugRepository>(
    "NavigationMenus/CheckMenuSlugRepository"
);

export namespace CheckMenuSlugRepository {
    export type Interface = ICheckMenuSlugRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuSlugCheck, RepositoryError>>;
}

export interface ICheckMenuSlugErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = ICheckMenuSlugErrors[keyof ICheckMenuSlugErrors];

export interface ICheckMenuSlugUseCase {
    execute(slug: string, groupId?: string): Promise<Result<MenuSlugCheck, UseCaseError>>;
}

export const CheckMenuSlugUseCase = createAbstraction<ICheckMenuSlugUseCase>(
    "NavigationMenus/CheckMenuSlugUseCase"
);

export namespace CheckMenuSlugUseCase {
    export type Interface = ICheckMenuSlugUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuSlugCheck, UseCaseError>>;
}
