import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { CmsReferenceEntry } from "../refTypes.js";

// Gateway

export interface IGetContentEntriesGatewayParams {
    entries: Array<{ id: string; modelId: string }>;
}

export interface IGetContentEntriesGatewayResult {
    latest: CmsReferenceEntry[];
    published: CmsReferenceEntry[];
}

export interface IGetContentEntriesGateway {
    execute(params: IGetContentEntriesGatewayParams): Promise<IGetContentEntriesGatewayResult>;
}

export const GetContentEntriesGateway = createAbstraction<IGetContentEntriesGateway>(
    "GetContentEntriesGateway"
);

export namespace GetContentEntriesGateway {
    export type Interface = IGetContentEntriesGateway;
    export type Params = IGetContentEntriesGatewayParams;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IGetContentEntriesGatewayResult>;
}

// UseCase

export interface IGetContentEntriesUseCaseParams {
    entries: Array<{ id: string; modelId: string }>;
}

export interface IGetContentEntriesUseCaseResult {
    latest: CmsReferenceEntry[];
    published: CmsReferenceEntry[];
}

export interface IGetContentEntriesErrors {
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetContentEntriesErrors[keyof IGetContentEntriesErrors];

export interface IGetContentEntriesUseCase {
    execute(
        params: IGetContentEntriesUseCaseParams
    ): Promise<Result<IGetContentEntriesUseCaseResult, UseCaseError>>;
}

export const GetContentEntriesUseCase = createAbstraction<IGetContentEntriesUseCase>(
    "GetContentEntriesUseCase"
);

export namespace GetContentEntriesUseCase {
    export type Interface = IGetContentEntriesUseCase;
    export type Params = IGetContentEntriesUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IGetContentEntriesUseCaseResult, UseCaseError>>;
}
