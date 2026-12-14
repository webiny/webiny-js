import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuDuplicatingError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuSlugLockedError } from "~/admin/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";

export interface IChangeMenuSlugGateway {
    execute(groupId: string, slug: string): Promise<MenuGroupData>;
}

export const ChangeMenuSlugGateway = createAbstraction<IChangeMenuSlugGateway>(
    "NavigationMenus/ChangeMenuSlugGateway"
);

export namespace ChangeMenuSlugGateway {
    export type Interface = IChangeMenuSlugGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuGroupData>;
}

export interface IChangeMenuSlugRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    slugTaken: NavigationMenuSlugTakenError;
    slugLocked: NavigationMenuSlugLockedError;
    duplicating: NavigationMenuDuplicatingError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type RepositoryError = IChangeMenuSlugRepositoryErrors[keyof IChangeMenuSlugRepositoryErrors];

export interface IChangeMenuSlugRepository {
    execute(groupId: string, slug: string): Promise<Result<MenuGroupData, RepositoryError>>;
}

export const ChangeMenuSlugRepository = createAbstraction<IChangeMenuSlugRepository>(
    "NavigationMenus/ChangeMenuSlugRepository"
);

export namespace ChangeMenuSlugRepository {
    export type Interface = IChangeMenuSlugRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuGroupData, RepositoryError>>;
}

export interface IChangeMenuSlugErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    slugTaken: NavigationMenuSlugTakenError;
    slugLocked: NavigationMenuSlugLockedError;
    duplicating: NavigationMenuDuplicatingError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type UseCaseError = IChangeMenuSlugErrors[keyof IChangeMenuSlugErrors];

export interface IChangeMenuSlugUseCase {
    execute(groupId: string, slug: string): Promise<Result<MenuGroupData, UseCaseError>>;
}

export const ChangeMenuSlugUseCase = createAbstraction<IChangeMenuSlugUseCase>(
    "NavigationMenus/ChangeMenuSlugUseCase"
);

export namespace ChangeMenuSlugUseCase {
    export type Interface = IChangeMenuSlugUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuGroupData, UseCaseError>>;
}
