import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CompareRevisionsError } from "~/admin/domain/errors.js";

export interface ICompareEntryRevisionsResult {
    html: string;
    summary: string;
}

export interface ICompareEntryRevisionsParams {
    modelId: string;
    revisionId1: string;
    revisionId2: string;
}

// Use Case

export interface ICompareEntryRevisionsErrors {
    compare: CompareRevisionsError;
    domain: DomainError;
}

type UseCaseError = ICompareEntryRevisionsErrors[keyof ICompareEntryRevisionsErrors];

export interface ICompareEntryRevisionsUseCase {
    execute(
        params: ICompareEntryRevisionsParams
    ): Promise<Result<ICompareEntryRevisionsResult, UseCaseError>>;
}

export const CompareEntryRevisionsUseCase = createAbstraction<ICompareEntryRevisionsUseCase>(
    "AiPowerUps/CompareEntryRevisionsUseCase"
);

export namespace CompareEntryRevisionsUseCase {
    export type Interface = ICompareEntryRevisionsUseCase;
    export type Params = ICompareEntryRevisionsParams;
    export type Comparison = ICompareEntryRevisionsResult;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ICompareEntryRevisionsResult, UseCaseError>>;
}

// Repository

export interface ICompareEntryRevisionsRepositoryErrors {
    compare: CompareRevisionsError;
    domain: DomainError;
}

type RepositoryError =
    ICompareEntryRevisionsRepositoryErrors[keyof ICompareEntryRevisionsRepositoryErrors];

export interface ICompareEntryRevisionsRepository {
    execute(
        params: ICompareEntryRevisionsParams
    ): Promise<Result<ICompareEntryRevisionsResult, RepositoryError>>;
}

export const CompareEntryRevisionsRepository = createAbstraction<ICompareEntryRevisionsRepository>(
    "AiPowerUps/CompareEntryRevisionsRepository"
);

export namespace CompareEntryRevisionsRepository {
    export type Interface = ICompareEntryRevisionsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ICompareEntryRevisionsResult, RepositoryError>>;
}

// Gateway

export interface ICompareEntryRevisionsGateway {
    // `null` when the API answers with no comparison and no error.
    execute(params: ICompareEntryRevisionsParams): Promise<ICompareEntryRevisionsResult | null>;
}

export const CompareEntryRevisionsGateway = createAbstraction<ICompareEntryRevisionsGateway>(
    "AiPowerUps/CompareEntryRevisionsGateway"
);

export namespace CompareEntryRevisionsGateway {
    export type Interface = ICompareEntryRevisionsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ICompareEntryRevisionsResult | null>;
}
