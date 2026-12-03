import { createAbstraction, type Result } from "@webiny/feature/api";
import type { ResolvedNavigationMenu } from "~/api/domain/resolvedMenu.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError
} from "~/api/domain/errors.js";

export interface GetWebsiteMenuInput {
    slug: string;
    language?: string;
}

type IGetWebsiteMenuError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IGetWebsiteMenuUseCase {
    execute(
        input: GetWebsiteMenuInput
    ): Promise<Result<ResolvedNavigationMenu, IGetWebsiteMenuError>>;
}

export const GetWebsiteMenuUseCase = createAbstraction<IGetWebsiteMenuUseCase>(
    "NavigationMenus/GetWebsiteMenuUseCase"
);

export namespace GetWebsiteMenuUseCase {
    export type Interface = IGetWebsiteMenuUseCase;
    export type Input = GetWebsiteMenuInput;
    export type Output = ResolvedNavigationMenu;
    export type Error = IGetWebsiteMenuError;
}
