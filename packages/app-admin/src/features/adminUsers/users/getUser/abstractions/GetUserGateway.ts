import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IUserRoleRef {
    id: string;
    slug: string;
    name: string;
}

export interface IUserTeamRef {
    id: string;
    slug: string;
    name: string;
}

export interface IGetUserGatewayResult {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatar: any;
    external: boolean;
    roles: IUserRoleRef[];
    teams: IUserTeamRef[];
}

export interface IGetUserGateway {
    /** Resolves `null` when the API has no such user. */
    execute(params: IGetUserGatewayParams): Promise<IGetUserGatewayResult | null>;
}

export interface IGetUserGatewayParams {
    id: string;
}

export const GetUserGateway = createAbstraction<IGetUserGateway>("GetUserGateway");

export namespace GetUserGateway {
    export type Interface = IGetUserGateway;
    export type Params = IGetUserGatewayParams;
    export type Result = IGetUserGatewayResult;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IGetUserGatewayResult | null>;
}
