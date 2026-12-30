import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuDuplicatingError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuSlugLockedError } from "~/admin/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";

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
