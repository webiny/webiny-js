import { createAbstraction } from "@webiny/feature/admin";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";

export interface IGetMenuBuildStatusGateway {
    execute(menuId: string): Promise<MenuBuildStatus>;
}

export const GetMenuBuildStatusGateway = createAbstraction<IGetMenuBuildStatusGateway>(
    "NavigationMenus/GetMenuBuildStatusGateway"
);

export namespace GetMenuBuildStatusGateway {
    export type Interface = IGetMenuBuildStatusGateway;
}

export interface IGetMenuBuildStatusUseCase {
    execute(menuId: string): Promise<MenuBuildStatus>;
}

export const GetMenuBuildStatusUseCase = createAbstraction<IGetMenuBuildStatusUseCase>(
    "NavigationMenus/GetMenuBuildStatusUseCase"
);

export namespace GetMenuBuildStatusUseCase {
    export type Interface = IGetMenuBuildStatusUseCase;
}
