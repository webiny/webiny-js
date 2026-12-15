import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IDeleteMenuGateway {
    execute(menuId: string): Promise<void>;
}

export const DeleteMenuGateway = createAbstraction<IDeleteMenuGateway>(
    "NavigationMenus/DeleteMenuGateway"
);

export namespace DeleteMenuGateway {
    export type Interface = IDeleteMenuGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
