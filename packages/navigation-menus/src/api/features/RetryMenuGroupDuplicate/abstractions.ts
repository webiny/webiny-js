import { createAbstraction, type Result } from "@webiny/feature/api";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";

type IRetryMenuGroupDuplicateError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IRetryMenuGroupDuplicateUseCase {
    /** Starts a new task for a group that is still duplicating. An active task is left alone. */
    execute(groupId: string): Promise<Result<void, IRetryMenuGroupDuplicateError>>;
}

export const RetryMenuGroupDuplicateUseCase = createAbstraction<IRetryMenuGroupDuplicateUseCase>(
    "NavigationMenus/RetryMenuGroupDuplicateUseCase"
);

export namespace RetryMenuGroupDuplicateUseCase {
    export type Interface = IRetryMenuGroupDuplicateUseCase;
    export type Error = IRetryMenuGroupDuplicateError;
}
