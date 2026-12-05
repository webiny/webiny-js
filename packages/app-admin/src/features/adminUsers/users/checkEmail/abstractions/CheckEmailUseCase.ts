import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { UserNotAuthorizedError } from "~/domain/adminUser/errors.js";
import type { EmailStatus } from "./CheckEmailGateway.js";

export interface ICheckEmailErrors {
    notAuthorized: UserNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = ICheckEmailErrors[keyof ICheckEmailErrors];

export interface ICheckEmailUseCase {
    execute(email: string): Promise<Result<EmailStatus, UseCaseError>>;
}

export const CheckEmailUseCase = createAbstraction<ICheckEmailUseCase>("CheckEmailUseCase");

export namespace CheckEmailUseCase {
    export type Interface = ICheckEmailUseCase;
    export type Status = EmailStatus;
    export type Error = UseCaseError;
    export type Return = Promise<Result<EmailStatus, UseCaseError>>;
}
