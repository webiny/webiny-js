import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";

export interface IListNodeTypesGateway {
    execute(): Promise<NodeTypeInfo[]>;
}

export const ListNodeTypesGateway = createAbstraction<IListNodeTypesGateway>(
    "NavigationMenus/ListNodeTypesGateway"
);

export namespace ListNodeTypesGateway {
    export type Interface = IListNodeTypesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<NodeTypeInfo[]>;
}
