import { createAbstraction } from "@webiny/feature/admin";
import type { MenuCopiesData } from "~/admin/domain/MenuCopiesData.js";

export interface IGetMenuCopiesGateway {
    execute(menuId: string): Promise<MenuCopiesData>;
}

export const GetMenuCopiesGateway = createAbstraction<IGetMenuCopiesGateway>(
    "NavigationMenus/GetMenuCopiesGateway"
);

export namespace GetMenuCopiesGateway {
    export type Interface = IGetMenuCopiesGateway;
}

export interface IGetMenuCopiesUseCase {
    execute(menuId: string): Promise<MenuCopiesData>;
}

export const GetMenuCopiesUseCase = createAbstraction<IGetMenuCopiesUseCase>(
    "NavigationMenus/GetMenuCopiesUseCase"
);

export namespace GetMenuCopiesUseCase {
    export type Interface = IGetMenuCopiesUseCase;
}
