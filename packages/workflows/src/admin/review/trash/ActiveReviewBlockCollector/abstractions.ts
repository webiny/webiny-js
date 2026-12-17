import { createAbstraction } from "@webiny/feature/admin";
import type { ReviewActiveOnTrashErrorData } from "~/shared/review/errors.js";

export interface IActiveReviewBlockCollector {
    begin(targetIds: string[]): string;
    collects(data: ReviewActiveOnTrashErrorData): boolean;
    add(data: ReviewActiveOnTrashErrorData): void;
    drain(runId: string): ReviewActiveOnTrashErrorData[];
    end(runId: string): void;
}

export const ActiveReviewBlockCollector = createAbstraction<IActiveReviewBlockCollector>(
    "Workflows/ActiveReviewBlockCollector"
);

export namespace ActiveReviewBlockCollector {
    export type Interface = IActiveReviewBlockCollector;
}
