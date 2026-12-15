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
