import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { CmsReferenceEntry } from "../refTypes.js";

// Gateway

export interface ISearchContentEntriesGatewayParams {
    modelIds: string[];
    query?: string;
    limit?: number;
}

export interface ISearchContentEntriesGatewayResult {
    data: CmsReferenceEntry[];
}

export interface ISearchContentEntriesGateway {
    execute(
        params: ISearchContentEntriesGatewayParams
    ): Promise<ISearchContentEntriesGatewayResult>;
}

export const SearchContentEntriesGateway = createAbstraction<ISearchContentEntriesGateway>(
    "SearchContentEntriesGateway"
);

export namespace SearchContentEntriesGateway {
    export type Interface = ISearchContentEntriesGateway;
    export type Params = ISearchContentEntriesGatewayParams;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ISearchContentEntriesGatewayResult>;
}

// UseCase

export interface ISearchContentEntriesUseCaseParams {
    modelIds: string[];
    query?: string;
    limit?: number;
}

export interface ISearchContentEntriesUseCaseResult {
    data: CmsReferenceEntry[];
}

export interface ISearchContentEntriesErrors {
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ISearchContentEntriesErrors[keyof ISearchContentEntriesErrors];

export interface ISearchContentEntriesUseCase {
    execute(
        params: ISearchContentEntriesUseCaseParams
    ): Promise<Result<ISearchContentEntriesUseCaseResult, UseCaseError>>;
}

export const SearchContentEntriesUseCase = createAbstraction<ISearchContentEntriesUseCase>(
    "SearchContentEntriesUseCase"
);

export namespace SearchContentEntriesUseCase {
    export type Interface = ISearchContentEntriesUseCase;
    export type Params = ISearchContentEntriesUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ISearchContentEntriesUseCaseResult, UseCaseError>>;
}
