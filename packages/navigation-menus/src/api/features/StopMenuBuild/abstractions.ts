import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface StopMenuBuildInput {
    menuId: string;
}

type IStopMenuBuildError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IStopMenuBuildUseCase {
    execute(input: StopMenuBuildInput): Promise<Result<void, IStopMenuBuildError>>;
}

export const StopMenuBuildUseCase = createAbstraction<IStopMenuBuildUseCase>(
    "NavigationMenus/StopMenuBuildUseCase"
);

export namespace StopMenuBuildUseCase {
    export type Interface = IStopMenuBuildUseCase;
    export type Input = StopMenuBuildInput;
    export type Error = IStopMenuBuildError;
}
