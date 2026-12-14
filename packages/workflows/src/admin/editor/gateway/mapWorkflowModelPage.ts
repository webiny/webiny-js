import type { WorkflowModelPageDto } from "./dto.js";
import type { WorkflowModelRowDto } from "./dto.js";
import type { WorkflowModelPage } from "~/admin/editor/domain/types.js";
import type { WorkflowModelRow } from "~/admin/editor/domain/types.js";

const mapRow = (dto: WorkflowModelRowDto): WorkflowModelRow => {
    const workflow = dto.workflow ?? null;
    return {
        model: dto.model,
        modelId: dto.modelId,
        name: dto.name,
        workflow: workflow
            ? { id: workflow.id, name: workflow.name, stepCount: workflow.stepCount }
            : null
    };
};

export const mapWorkflowModelPage = (dto: WorkflowModelPageDto): WorkflowModelPage => {
    return {
        rows: dto.rows.map(mapRow),
        cursor: dto.meta.cursor ?? null,
        hasMoreItems: dto.meta.hasMoreItems
    };
};
