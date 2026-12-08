import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { TestMailNotAuthorizedError } from "~/domain/errors.js";
import type { TestMailNotConfiguredError } from "~/domain/errors.js";

// Gateway

export interface ISendTestMailGateway {
    execute(to: string): Promise<void>;
}

export const SendTestMailGateway = createAbstraction<ISendTestMailGateway>(
    "Mailer/SendTestMailGateway"
);

export namespace SendTestMailGateway {
    export type Interface = ISendTestMailGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

// Use Case

export interface ISendTestMailErrors {
    notAuthorized: TestMailNotAuthorizedError;
    notConfigured: TestMailNotConfiguredError;
    domain: DomainError;
}

type UseCaseError = ISendTestMailErrors[keyof ISendTestMailErrors];

export interface ISendTestMailUseCase {
    execute(to: string): Promise<Result<void, UseCaseError>>;
}

export const SendTestMailUseCase = createAbstraction<ISendTestMailUseCase>(
    "Mailer/SendTestMailUseCase"
);

export namespace SendTestMailUseCase {
    export type Interface = ISendTestMailUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
