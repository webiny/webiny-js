import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { DuplicateMenuGroupInput } from "./DuplicateMenuGroupGateway.js";

export interface IDuplicateMenuGroupRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    slugTaken: NavigationMenuSlugTakenError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type RepositoryError =
    IDuplicateMenuGroupRepositoryErrors[keyof IDuplicateMenuGroupRepositoryErrors];

export interface IDuplicateMenuGroupRepository {
    execute(input: DuplicateMenuGroupInput): Promise<Result<MenuGroupData, RepositoryError>>;
}

export const DuplicateMenuGroupRepository = createAbstraction<IDuplicateMenuGroupRepository>(
    "NavigationMenus/DuplicateMenuGroupRepository"
);

export namespace DuplicateMenuGroupRepository {
    export type Interface = IDuplicateMenuGroupRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuGroupData, RepositoryError>>;
}
