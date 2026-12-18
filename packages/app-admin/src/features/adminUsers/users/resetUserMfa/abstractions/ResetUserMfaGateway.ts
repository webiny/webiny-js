import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IResetUserMfaGatewayParams {
    id: string;
}

export interface IResetUserMfaGateway {
    execute(params: IResetUserMfaGatewayParams): Promise<boolean>;
}

export const ResetUserMfaGateway = createAbstraction<IResetUserMfaGateway>("ResetUserMfaGateway");

export namespace ResetUserMfaGateway {
    export type Interface = IResetUserMfaGateway;
    export type Params = IResetUserMfaGatewayParams;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<boolean>;
}
