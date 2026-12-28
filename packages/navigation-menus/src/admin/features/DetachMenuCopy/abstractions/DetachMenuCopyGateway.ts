import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";

export interface IDetachMenuCopyGateway {
    execute(menuId: string, slug: string): Promise<MenuGroupData>;
}

export const DetachMenuCopyGateway = createAbstraction<IDetachMenuCopyGateway>(
    "NavigationMenus/DetachMenuCopyGateway"
);

export namespace DetachMenuCopyGateway {
    export type Interface = IDetachMenuCopyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuGroupData>;
}
