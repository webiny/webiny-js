import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";

export interface RestoreMenuNodesInput {
    menuId: string;
    nodeIds: string[];
    token: MenuEditToken;
}

export interface IRestoreMenuNodesGateway {
    execute(input: RestoreMenuNodesInput): Promise<MenuWriteResult>;
}

export const RestoreMenuNodesGateway = createAbstraction<IRestoreMenuNodesGateway>(
    "NavigationMenus/RestoreMenuNodesGateway"
);

export namespace RestoreMenuNodesGateway {
    export type Interface = IRestoreMenuNodesGateway;
    export type Params = RestoreMenuNodesInput;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuWriteResult>;
}
