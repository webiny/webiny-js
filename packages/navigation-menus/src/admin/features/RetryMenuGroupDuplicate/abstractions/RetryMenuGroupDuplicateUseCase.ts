import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";

export interface IRetryMenuGroupDuplicateErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type UseCaseError = IRetryMenuGroupDuplicateErrors[keyof IRetryMenuGroupDuplicateErrors];

export interface IRetryMenuGroupDuplicateUseCase {
    execute(groupId: string): Promise<Result<void, UseCaseError>>;
}

export const RetryMenuGroupDuplicateUseCase = createAbstraction<IRetryMenuGroupDuplicateUseCase>(
    "NavigationMenus/RetryMenuGroupDuplicateUseCase"
);

export namespace RetryMenuGroupDuplicateUseCase {
    export type Interface = IRetryMenuGroupDuplicateUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
