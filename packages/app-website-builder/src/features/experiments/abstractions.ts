import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CreateExperimentInput } from "./types.js";
import type { CreateVariantInput } from "./types.js";
import type { ExperimentDto } from "./types.js";
import type { UpdateExperimentInput } from "./types.js";
import type { UpdateVariantInput } from "./types.js";
import type { VariantContentDto } from "./types.js";
import type { VariantDto } from "./types.js";

/**
 * Throws `GatewayError` on any failure, with the API's own code, message and data. `getExperiment` and
 * `getVariant` return `null` when the API returns no record and no error.
 */
export interface IExperimentsGateway {
    listExperiments(pageEntryId: string): Promise<ExperimentDto[]>;
    getExperiment(id: string): Promise<ExperimentDto | null>;
    listVariants(experimentId: string): Promise<VariantDto[]>;
    getVariant(id: string): Promise<VariantContentDto | null>;
    createExperiment(input: CreateExperimentInput): Promise<ExperimentDto>;
    updateExperiment(id: string, input: UpdateExperimentInput): Promise<ExperimentDto>;
    startExperiment(id: string): Promise<ExperimentDto>;
    stopExperiment(id: string): Promise<ExperimentDto>;
    deleteExperiment(id: string): Promise<boolean>;
    // Runtime kill-switch, keyed on the experiment entryId (matches the serving/getPageExperiment id).
    pauseExperiment(experimentEntryId: string): Promise<boolean>;
    resumeExperiment(experimentEntryId: string): Promise<boolean>;
    getExperimentPaused(experimentEntryId: string): Promise<boolean>;
    createVariant(input: CreateVariantInput): Promise<VariantDto>;
    updateVariant(id: string, input: UpdateVariantInput): Promise<VariantDto>;
    deleteVariant(id: string): Promise<boolean>;
}

export const ExperimentsGateway = createAbstraction<IExperimentsGateway>(
    "WebsiteBuilder/ExperimentsGateway"
);

export namespace ExperimentsGateway {
    export type Interface = IExperimentsGateway;
    // Thrown, never returned: the use cases turn it into a failed `Result`.
    export type Error = GatewayError;
}
