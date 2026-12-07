import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IGetCurrentUserGatewayResult {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatar: any;
    external: boolean;
}

export interface IGetCurrentUserGateway {
    execute(): Promise<IGetCurrentUserGatewayResult>;
}

export const GetCurrentUserGateway = createAbstraction<IGetCurrentUserGateway>(
    "AdminUsers/GetCurrentUserGateway"
);

export namespace GetCurrentUserGateway {
    export type Interface = IGetCurrentUserGateway;
    export type Result = IGetCurrentUserGatewayResult;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IGetCurrentUserGatewayResult>;
}
