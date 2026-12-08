import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ExperimentAnalyticsConfig } from "~/domain/experiment/abstractions.js";
import type { ExperimentGoals } from "~/domain/experiment/abstractions.js";
import type { ExperimentTargeting } from "~/domain/experiment/abstractions.js";
import type { ExperimentTrafficSplit } from "~/domain/experiment/abstractions.js";
import type { WbExperiment } from "~/domain/experiment/abstractions.js";
import { ExperimentNotFoundError } from "~/domain/experiment/errors.js";
import { ExperimentPersistenceError } from "~/domain/experiment/errors.js";
import { ExperimentValidationError } from "~/domain/experiment/errors.js";

export interface IUpdateExperimentData {
    name?: string;
    trafficSplit?: ExperimentTrafficSplit;
    targeting?: ExperimentTargeting;
    goals?: ExperimentGoals;
    analytics?: ExperimentAnalyticsConfig;
}

export interface IUpdateExperimentParams {
    id: string;
    data: IUpdateExperimentData;
}

export interface IUpdateExperimentRepository {
    execute(params: IUpdateExperimentParams): Promise<Result<WbExperiment, RepositoryError>>;
}

export interface IUpdateExperimentRepositoryErrors {
    notFound: ExperimentNotFoundError;
    validation: ExperimentValidationError;
    persistence: ExperimentPersistenceError;
}

type RepositoryError = IUpdateExperimentRepositoryErrors[keyof IUpdateExperimentRepositoryErrors];

export const UpdateExperimentRepository = createAbstraction<IUpdateExperimentRepository>(
    "Wb/UpdateExperimentRepository"
);

export namespace UpdateExperimentRepository {
    export type Interface = IUpdateExperimentRepository;
    export type Params = IUpdateExperimentParams;
    export type Return = Promise<Result<WbExperiment, RepositoryError>>;
    export type Error = RepositoryError;
}
