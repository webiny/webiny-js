import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";

export interface IGetMenuGateway {
    execute(menuId: string, revision: string): Promise<MenuDetails | null>;
}

export const GetMenuGateway = createAbstraction<IGetMenuGateway>("NavigationMenus/GetMenuGateway");

export namespace GetMenuGateway {
    export type Interface = IGetMenuGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuDetails | null>;
}
