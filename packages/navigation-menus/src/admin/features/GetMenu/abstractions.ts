import { createAbstraction } from "@webiny/feature/admin";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";

export interface IGetMenuGateway {
    execute(menuId: string, revision: string): Promise<MenuDetails>;
}

export const GetMenuGateway = createAbstraction<IGetMenuGateway>("NavigationMenus/GetMenuGateway");

export namespace GetMenuGateway {
    export type Interface = IGetMenuGateway;
}

export interface IGetMenuUseCase {
    execute(menuId: string, revision: string): Promise<MenuDetails>;
}

export const GetMenuUseCase = createAbstraction<IGetMenuUseCase>("NavigationMenus/GetMenuUseCase");

export namespace GetMenuUseCase {
    export type Interface = IGetMenuUseCase;
}
