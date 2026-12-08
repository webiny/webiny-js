import { createAbstraction } from "@webiny/feature/admin";
import type { CreateExperimentInput } from "./types.js";
import type { ExperimentDto } from "./types.js";
import type { UpdateExperimentInput } from "./types.js";
import type { UpdateVariantInput } from "./types.js";
import type { VariantContentDto } from "./types.js";
import type { VariantDto } from "./types.js";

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
    createVariant(input: { experimentId: string; name: string }): Promise<VariantDto>;
    updateVariant(id: string, input: UpdateVariantInput): Promise<VariantDto>;
    deleteVariant(id: string): Promise<boolean>;
}

export const ExperimentsGateway = createAbstraction<IExperimentsGateway>(
    "WebsiteBuilder/ExperimentsGateway"
);

export namespace ExperimentsGateway {
    export type Interface = IExperimentsGateway;
}
