import type { ReviewSystemWorkflow } from "@webiny/workflows/shared/review/ReviewSystemWorkflow.js";

export interface CmsEntryListWhereSystemWorkflow {
    workflowId?: string;
    workflowId_in?: string[];
    reviewState?: string;
    reviewState_in?: string[];
    stepId?: string;
    stepId_in?: string[];
    stepState?: string;
    stepState_in?: string[];
}

declare module "@webiny/api-headless-cms/types/types.js" {
    export interface ICmsEntrySystem {
        workflow?: ReviewSystemWorkflow | null;
    }

    export interface CmsEntryListWhereSystem {
        workflow?: CmsEntryListWhereSystemWorkflow;
    }
}
