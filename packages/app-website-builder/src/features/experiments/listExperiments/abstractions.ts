import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ExperimentNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { ExperimentDto } from "../types.js";

export interface IListExperimentsErrors {
    notAuthorized: ExperimentNotAuthorizedError;
    gateway: GatewayError;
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
