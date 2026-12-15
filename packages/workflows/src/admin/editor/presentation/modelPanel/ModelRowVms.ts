import type { WorkflowModelRow } from "~/admin/editor/domain/types.js";
import type { ModelRowVm } from "./abstractions.js";

export interface ModelRowsParams {
    rows: WorkflowModelRow[];
    activeModelId: string | null;
    draftOpen: boolean;
    draftIsNew: boolean;
    draftDirty: boolean;
    draftStepCount: number;
    actionsDisabled: boolean;
}

export class ModelRowVms {
    public static build(params: ModelRowsParams): ModelRowVm[] {
        return params.rows.map(row => {
            const active = row.modelId === params.activeModelId;
            return {
                modelId: row.modelId,
                name: row.name,
                subLine: ModelRowVms.getSubLine(row, active, params),
                bound: row.workflow !== null,
                unsaved: active && params.draftDirty,
                active,
                actionsDisabled: params.actionsDisabled
            };
        });
    }

    private static getSubLine(
        row: WorkflowModelRow,
        active: boolean,
        params: ModelRowsParams
    ): string {
        if (active && params.draftOpen && !params.draftIsNew) {
            const count = params.draftStepCount;
            return `${count} ${count === 1 ? "step" : "steps"}`;
        }
        if (row.workflow === null) {
            return "No workflow";
        }
        const count = row.workflow.stepCount;
        return `${count} ${count === 1 ? "step" : "steps"}`;
    }
}
