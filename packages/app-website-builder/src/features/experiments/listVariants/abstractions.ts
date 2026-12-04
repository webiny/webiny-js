import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    ExperimentNotFoundError,
    VariantNotAuthorizedError
} from "~/domain/Experiment/errors.js";
import type { VariantDto } from "../types.js";

export interface IListVariantsErrors {
    notFound: ExperimentNotFoundError;
    notAuthorized: VariantNotAuthorizedError;
    gateway: GatewayError;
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
