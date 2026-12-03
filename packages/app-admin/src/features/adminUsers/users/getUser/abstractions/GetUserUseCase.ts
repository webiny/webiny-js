import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { UserNotAuthorizedError, UserNotFoundError } from "~/domain/adminUser/errors.js";
import type { IGetUserGatewayResult } from "./GetUserGateway.js";

export type IGetUserUseCaseResult = IGetUserGatewayResult;

export interface IGetUserUseCaseParams {
    id: string;
}

export interface IGetUserErrors {
    notFound: UserNotFoundError;
    notAuthorized: UserNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IGetUserErrors[keyof IGetUserErrors];

export interface IGetUserUseCase {
    execute(params: IGetUserUseCaseParams): Promise<Result<IGetUserUseCaseResult, UseCaseError>>;
}

export const GetUserUseCase = createAbstraction<IGetUserUseCase>("GetUserUseCase");

export namespace GetUserUseCase {
    export type Interface = IGetUserUseCase;
    export type Params = IGetUserUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IGetUserUseCaseResult, UseCaseError>>;
}
