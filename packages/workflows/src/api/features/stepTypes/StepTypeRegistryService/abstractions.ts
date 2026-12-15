import { createAbstraction } from "@webiny/feature/api";
import type { StepType } from "~/api/features/stepTypes/StepType/abstractions.js";

export interface IStepTypeRegistryService {
    get(type: string): StepType.Interface | null;
    list(): StepType.Interface[];
}

export const StepTypeRegistryService =
    createAbstraction<IStepTypeRegistryService>("StepTypeRegistryService");

export namespace StepTypeRegistryService {
    export type Interface = IStepTypeRegistryService;
}
