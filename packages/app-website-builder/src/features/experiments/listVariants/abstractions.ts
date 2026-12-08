import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ExperimentNotFoundError } from "~/domain/Experiment/errors.js";
import type { VariantNotAuthorizedError } from "~/domain/Experiment/errors.js";
import type { VariantDto } from "../types.js";

export interface IListVariantsErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: VariantNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListVariantsErrors[keyof IListVariantsErrors];

/**
 * Lists the variants of an experiment.
 */
export interface IListVariantsUseCase {
    execute(experimentId: string): Promise<Result<VariantDto[], UseCaseError>>;
}

export const ListVariantsUseCase = createAbstraction<IListVariantsUseCase>(
    "WebsiteBuilder/ListVariantsUseCase"
);

export namespace ListVariantsUseCase {
    export type Interface = IListVariantsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<VariantDto[], UseCaseError>>;
}
