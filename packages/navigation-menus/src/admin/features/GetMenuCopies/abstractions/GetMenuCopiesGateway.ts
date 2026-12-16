import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";

export interface IGetMenuCopiesGateway {
    execute(menuId: string): Promise<MenuCopiesData | null>;
}

export const GetMenuCopiesGateway = createAbstraction<IGetMenuCopiesGateway>(
    "NavigationMenus/GetMenuCopiesGateway"
);

export namespace GetMenuCopiesGateway {
    export type Interface = IGetMenuCopiesGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuCopiesData | null>;
}
