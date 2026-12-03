import { createAbstraction, type Result } from "@webiny/feature/api";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError
} from "~/api/domain/errors.js";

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
