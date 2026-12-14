import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ExperimentNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { ExperimentDto } from "../types.js";

export interface IListExperimentsErrors {
    notAuthorized: ExperimentNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListExperimentsErrors[keyof IListExperimentsErrors];

/**
 * Lists the experiments of a page (by the page's entry id).
 */
export interface IListExperimentsUseCase {
    execute(pageEntryId: string): Promise<Result<ExperimentDto[], UseCaseError>>;
}

export const ListExperimentsUseCase = createAbstraction<IListExperimentsUseCase>(
    "WebsiteBuilder/ListExperimentsUseCase"
);

export namespace ListExperimentsUseCase {
    export type Interface = IListExperimentsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ExperimentDto[], UseCaseError>>;
}
