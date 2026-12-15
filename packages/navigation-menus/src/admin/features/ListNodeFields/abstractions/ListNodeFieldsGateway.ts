import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";

export interface IListNodeFieldsGateway {
    execute(): Promise<NodeFieldsData>;
}

export const ListNodeFieldsGateway = createAbstraction<IListNodeFieldsGateway>(
    "NavigationMenus/ListNodeFieldsGateway"
);

export namespace ListNodeFieldsGateway {
    export type Interface = IListNodeFieldsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<NodeFieldsData>;
}
