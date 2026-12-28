import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IDeleteMenuRevisionGateway {
    execute(revisionId: string): Promise<boolean>;
}

export const DeleteMenuRevisionGateway = createAbstraction<IDeleteMenuRevisionGateway>(
    "NavigationMenus/DeleteMenuRevisionGateway"
);

export namespace DeleteMenuRevisionGateway {
    export type Interface = IDeleteMenuRevisionGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<boolean>;
}
