import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AiCapabilityDisabledError } from "~/admin/domain/errors.js";
import type { AiCapabilityNotConfiguredError } from "~/admin/domain/errors.js";
import type { AiModelNotAvailableError } from "~/admin/domain/errors.js";

export interface GenerateEntryContentParams {
    prompt: string;
    modelId: string;
    projectId?: string | null;
    excludedFileIds?: string[] | null;
    readerPersonaId?: string | null;
    writerPersonaId?: string | null;
    additionalFileIds?: string[] | null;
}

// Use Case

export interface IGenerateEntryContentErrors {
    capabilityDisabled: AiCapabilityDisabledError;
    capabilityNotConfigured: AiCapabilityNotConfiguredError;
    modelNotAvailable: AiModelNotAvailableError;
    domain: DomainError;
}

type UseCaseError = IGenerateEntryContentErrors[keyof IGenerateEntryContentErrors];

export interface IGenerateEntryContentUseCase {
    execute(params: GenerateEntryContentParams): Promise<Result<void, UseCaseError>>;
}

export const GenerateEntryContentUseCase = createAbstraction<IGenerateEntryContentUseCase>(
    "AiPowerUps/GenerateEntryContentUseCase"
);

export namespace GenerateEntryContentUseCase {
    export type Interface = IGenerateEntryContentUseCase;
    export type Params = GenerateEntryContentParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Gateway

export interface IGenerateEntryContentGateway {
    execute(params: GenerateEntryContentParams): Promise<void>;
}

export const GenerateEntryContentGateway = createAbstraction<IGenerateEntryContentGateway>(
    "AiPowerUps/GenerateEntryContentGateway"
);

export namespace GenerateEntryContentGateway {
    export type Interface = IGenerateEntryContentGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
