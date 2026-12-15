import { createAbstraction } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";

export interface IStuckStepService {
    check(review: ReviewData): Promise<ReviewData>;
}

export const StuckStepService = createAbstraction<IStuckStepService>("StuckStepService");

export namespace StuckStepService {
    export type Interface = IStuckStepService;
}
