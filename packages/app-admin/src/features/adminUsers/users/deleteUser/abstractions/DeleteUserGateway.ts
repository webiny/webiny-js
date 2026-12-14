import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IDeleteUserGatewayParams {
    id: string;
}

export interface IDeleteUserGateway {
    execute(params: IDeleteUserGatewayParams): Promise<boolean>;
}

export const DeleteUserGateway = createAbstraction<IDeleteUserGateway>("DeleteUserGateway");

export namespace DeleteUserGateway {
    export type Interface = IDeleteUserGateway;
    export type Params = IDeleteUserGatewayParams;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<boolean>;
}
