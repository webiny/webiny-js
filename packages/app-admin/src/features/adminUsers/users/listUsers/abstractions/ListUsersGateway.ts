import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface IListUsersGatewayResult {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatar: any;
    createdOn: string;
    external: boolean;
}

export interface IListUsersGateway {
    execute(): Promise<IListUsersGatewayResult[]>;
}

export const ListUsersGateway = createAbstraction<IListUsersGateway>("ListUsersGateway");

export namespace ListUsersGateway {
    export type Interface = IListUsersGateway;
    export type Result = IListUsersGatewayResult;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListUsersGatewayResult[]>;
}
