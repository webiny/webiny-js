import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";

export interface IUnpublishMenuGateway {
    execute(menuId: string, token: MenuEditToken): Promise<MenuWriteResult>;
}

export const UnpublishMenuGateway = createAbstraction<IUnpublishMenuGateway>(
    "NavigationMenus/UnpublishMenuGateway"
);

export namespace UnpublishMenuGateway {
    export type Interface = IUnpublishMenuGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuWriteResult>;
}
