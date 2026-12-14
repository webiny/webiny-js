import { createEmptyStepFormOptions } from "~/admin/editor/presentation/stepForm/createEmptyStepFormOptions.js";
import type { StepFormOptions } from "~/admin/editor/presentation/stepForm/StepFormOptions.js";

// The options the drawer provides, all lists loaded and empty; override one section per test.
export const createStepFormOptions = (
    overrides: Partial<StepFormOptions> = {}
): StepFormOptions => {
    return { ...createEmptyStepFormOptions(), ...overrides };
};
