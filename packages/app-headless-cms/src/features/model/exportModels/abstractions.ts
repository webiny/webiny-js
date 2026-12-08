import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "~/types.js";
import type { CmsGroup } from "~/types.js";
import type { ModelExportInvalidError } from "~/domain/contentModel/errors.js";
import type { ModelNotAuthorizedError } from "~/domain/contentModel/errors.js";

// Gateway

export interface IExportModelsGateway {
    /** Resolves the exported structure as the JSON string the API returns. */
    execute(models?: string[]): Promise<string>;
}

export const ExportModelsGateway = createAbstraction<IExportModelsGateway>("ExportModelsGateway");

export namespace ExportModelsGateway {
    export type Interface = IExportModelsGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<string>;
}

// UseCase

export interface IExportModelsUseCaseResponse {
    models: CmsModel[];
    groups: CmsGroup[];
}

export interface IExportModelsErrors {
    notAuthorized: ModelNotAuthorizedError;
    // The API's answer isn't the expected JSON.
    invalid: ModelExportInvalidError;
    domain: DomainError;
}

type UseCaseError = IExportModelsErrors[keyof IExportModelsErrors];

export interface IExportModelsUseCase {
    execute(models?: string[]): Promise<Result<IExportModelsUseCaseResponse, UseCaseError>>;
}

export const ExportModelsUseCase = createAbstraction<IExportModelsUseCase>("ExportModelsUseCase");

export namespace ExportModelsUseCase {
    export type Interface = IExportModelsUseCase;
    export type Response = IExportModelsUseCaseResponse;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IExportModelsUseCaseResponse, UseCaseError>>;
}
