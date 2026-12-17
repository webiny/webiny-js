import { createAbstraction } from "@webiny/feature/api";

export interface ForcedPublishReviewOverrideParams {
    namespace: string;
    revisionId: string;
    label: "entry" | "page";
}

export interface IForcedPublishReviewOverride {
    override(params: ForcedPublishReviewOverrideParams): Promise<void>;
}

export const ForcedPublishReviewOverride = createAbstraction<IForcedPublishReviewOverride>(
    "ForcedPublishReviewOverride"
);

export namespace ForcedPublishReviewOverride {
    export type Interface = IForcedPublishReviewOverride;
    export type Params = ForcedPublishReviewOverrideParams;
}
