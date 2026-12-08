import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ValidateImportStructureResponseData } from "~/presentation/importContentModels/graphql.js";
import type { ImportStructureResponseData } from "~/presentation/importContentModels/graphql.js";
import type { ImportStructureVariables } from "~/presentation/importContentModels/graphql.js";
import type { ModelNotAuthorizedError } from "~/domain/contentModel/errors.js";
import type { ModelValidationError } from "~/domain/contentModel/errors.js";

export type ImportModelsData = ImportStructureVariables["data"];

/*
 * Both use cases are pass-through: there is no repository, so they turn the gateway's error into
 * a failed `Result` themselves. A model or group the import rejects is not a failure: its error
 * is part of the successful answer (`models[].error`, `groups[].error`).
 */

// ValidateImport

export interface IValidateImportGateway {
    execute(data: ImportModelsData): Promise<ValidateImportStructureResponseData>;
}

export const ValidateImportGateway =
    createAbstraction<IValidateImportGateway>("ValidateImportGateway");

export namespace ValidateImportGateway {
    export type Interface = IValidateImportGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ValidateImportStructureResponseData>;
}

export interface IValidateImportErrors {
    validation: ModelValidationError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type ValidateImportError = IValidateImportErrors[keyof IValidateImportErrors];

export interface IValidateImportUseCase {
    execute(
        data: ImportModelsData
    ): Promise<Result<ValidateImportStructureResponseData, ValidateImportError>>;
}

export const ValidateImportUseCase =
    createAbstraction<IValidateImportUseCase>("ValidateImportUseCase");

export namespace ValidateImportUseCase {
    export type Interface = IValidateImportUseCase;
    export type Error = ValidateImportError;
    export type Return = Promise<Result<ValidateImportStructureResponseData, ValidateImportError>>;
}

// ImportModels

export interface IImportModelsGateway {
    execute(data: ImportModelsData): Promise<ImportStructureResponseData>;
}

export const ImportModelsGateway = createAbstraction<IImportModelsGateway>("ImportModelsGateway");

export namespace ImportModelsGateway {
    export type Interface = IImportModelsGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ImportStructureResponseData>;
}

export interface IImportModelsErrors {
    validation: ModelValidationError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type ImportModelsError = IImportModelsErrors[keyof IImportModelsErrors];

export interface IImportModelsUseCase {
    execute(
        data: ImportModelsData
    ): Promise<Result<ImportStructureResponseData, ImportModelsError>>;
}

export const ImportModelsUseCase = createAbstraction<IImportModelsUseCase>("ImportModelsUseCase");

export namespace ImportModelsUseCase {
    export type Interface = IImportModelsUseCase;
    export type Error = ImportModelsError;
    export type Return = Promise<Result<ImportStructureResponseData, ImportModelsError>>;
}
