import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { UserNotFoundError } from "~/domain/adminUser/errors.js";
import type { IGetCurrentUserGatewayResult } from "./GetCurrentUserGateway.js";

export type IGetCurrentUserUseCaseResult = IGetCurrentUserGatewayResult;

export interface IGetCurrentUserErrors {
    notFound: UserNotFoundError;
    gateway: GatewayError;
}

type UseCaseError = IGetCurrentUserErrors[keyof IGetCurrentUserErrors];

export interface IGetCurrentUserUseCase {
    execute(): Promise<Result<IGetCurrentUserUseCaseResult, UseCaseError>>;
}

export const GetCurrentUserUseCase = createAbstraction<IGetCurrentUserUseCase>(
    "AdminUsers/GetCurrentUserUseCase"
);

export namespace GetCurrentUserUseCase {
    export type Interface = IGetCurrentUserUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IGetCurrentUserUseCaseResult, UseCaseError>>;
}
