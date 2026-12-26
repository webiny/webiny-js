import { createAbstraction } from "@webiny/feature/api";
import type { StepRunner } from "~/api/features/stepRun/StepRunner/abstractions.js";

export interface IStepRunnerRegistryService {
    get(type: string): StepRunner.Interface | null;
}

export const StepRunnerRegistryService = createAbstraction<IStepRunnerRegistryService>(
    "StepRunnerRegistryService"
);

export namespace StepRunnerRegistryService {
    export type Interface = IStepRunnerRegistryService;
}
