import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { UserNotAuthorizedError } from "~/domain/adminUser/errors.js";
import type { EmailStatus } from "./CheckEmailGateway.js";

export interface ICheckEmailErrors {
    notAuthorized: UserNotAuthorizedError;
    domain: DomainError;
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
