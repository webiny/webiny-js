import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

type IRetryMenuGroupDuplicateError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IRetryMenuGroupDuplicateUseCase {
    execute(groupId: string): Promise<Result<void, IRetryMenuGroupDuplicateError>>;
}

export const RetryMenuGroupDuplicateUseCase = createAbstraction<IRetryMenuGroupDuplicateUseCase>(
    "NavigationMenus/RetryMenuGroupDuplicateUseCase"
);

export namespace RetryMenuGroupDuplicateUseCase {
    export type Interface = IRetryMenuGroupDuplicateUseCase;
    export type Error = IRetryMenuGroupDuplicateError;
}
