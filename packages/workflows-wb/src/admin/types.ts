import type { SystemWorkflowValue } from "@webiny/workflows/admin/review/domain/types.js";

export type WithWorkflows<T> = T & {
    workflow: SystemWorkflowValue | null;
};

declare module "@webiny/app-website-builder/types.js" {
    export interface WbPageSystem {
        workflow: SystemWorkflowValue | null;
    }
}
