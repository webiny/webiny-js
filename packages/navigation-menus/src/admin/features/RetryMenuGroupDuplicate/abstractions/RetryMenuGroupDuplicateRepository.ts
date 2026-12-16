import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";

export interface IRetryMenuGroupDuplicateRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type RepositoryError =
    IRetryMenuGroupDuplicateRepositoryErrors[keyof IRetryMenuGroupDuplicateRepositoryErrors];

export interface IRetryMenuGroupDuplicateRepository {
    execute(groupId: string): Promise<Result<void, RepositoryError>>;
}

export const RetryMenuGroupDuplicateRepository =
    createAbstraction<IRetryMenuGroupDuplicateRepository>(
        "NavigationMenus/RetryMenuGroupDuplicateRepository"
    );

export namespace RetryMenuGroupDuplicateRepository {
    export type Interface = IRetryMenuGroupDuplicateRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}
