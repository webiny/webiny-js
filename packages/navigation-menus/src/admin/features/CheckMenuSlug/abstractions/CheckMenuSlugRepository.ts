import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuSlugCheck } from "./CheckMenuSlugGateway.js";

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
