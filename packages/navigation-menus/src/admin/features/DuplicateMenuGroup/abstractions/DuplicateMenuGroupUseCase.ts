import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { DuplicateMenuGroupInput } from "./DuplicateMenuGroupGateway.js";

export interface IDuplicateMenuGroupErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    slugTaken: NavigationMenuSlugTakenError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type UseCaseError = IDuplicateMenuGroupErrors[keyof IDuplicateMenuGroupErrors];

export interface IDuplicateMenuGroupUseCase {
    execute(input: DuplicateMenuGroupInput): Promise<Result<MenuGroupData, UseCaseError>>;
}

export const DuplicateMenuGroupUseCase = createAbstraction<IDuplicateMenuGroupUseCase>(
    "NavigationMenus/DuplicateMenuGroupUseCase"
);

export namespace DuplicateMenuGroupUseCase {
    export type Interface = IDuplicateMenuGroupUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuGroupData, UseCaseError>>;
}
