import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IDescribeNodeTypeGateway {
    execute(type: string, input?: Record<string, unknown>): Promise<unknown>;
}

export const DescribeNodeTypeGateway = createAbstraction<IDescribeNodeTypeGateway>(
    "NavigationMenus/DescribeNodeTypeGateway"
);

export namespace DescribeNodeTypeGateway {
    export type Interface = IDescribeNodeTypeGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<unknown>;
}
