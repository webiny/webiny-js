import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryValidationError } from "~/domain/contentEntry/errors.js";

export interface IBulkActionParams {
    model: CmsModel;
    action: string;
    where?: Record<string, unknown>;
    search?: string;
    data?: Record<string, unknown>;
}

export interface IBulkActionResult {
    id: string;
}

// Gateway

export interface IBulkActionGateway {
    execute(params: IBulkActionParams): Promise<IBulkActionResult>;
}

export const BulkActionGateway = createAbstraction<IBulkActionGateway>("BulkActionGateway");

export namespace BulkActionGateway {
    export type Interface = IBulkActionGateway;
    export type Params = IBulkActionParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IBulkActionResult>;
}

// Repository

export interface IBulkActionRepositoryErrors {
    validation: EntryValidationError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IBulkActionRepositoryErrors[keyof IBulkActionRepositoryErrors];

export interface IBulkActionRepository {
    execute(params: IBulkActionParams): Promise<Result<IBulkActionResult, RepositoryError>>;
}

export const BulkActionRepository =
    createAbstraction<IBulkActionRepository>("BulkActionRepository");

export namespace BulkActionRepository {
    export type Interface = IBulkActionRepository;
    export type Params = IBulkActionParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IBulkActionResult, RepositoryError>>;
}

// UseCase

/**
 * The errors running a bulk action can fail with. An extension whose API-side bulk action returns
 * its own error code can add that error here through module augmentation of
 * `webiny/admin/cms/entry/list`.
 */
export interface IBulkActionErrors {
    validation: EntryValidationError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkActionErrors[keyof IBulkActionErrors];

export interface IBulkActionUseCase {
    execute(params: IBulkActionParams): Promise<Result<IBulkActionResult, UseCaseError>>;
}

export const BulkActionUseCase = createAbstraction<IBulkActionUseCase>("BulkActionUseCase");

export namespace BulkActionUseCase {
    export type Interface = IBulkActionUseCase;
    export type Params = IBulkActionParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IBulkActionResult, UseCaseError>>;
}
