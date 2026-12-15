import type { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { AccessControl } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import type { WorkflowsPermissions } from "@webiny/workflows/api/features/permissions/WorkflowsPermissions/index.js";
import type { WorkflowValues } from "@webiny/workflows/api/domain/workflow/types.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

export interface CmsWorkflowReadCheckParams {
    permissions: WorkflowsPermissions.Interface;
    getModel: GetModelUseCase.Interface;
    accessControl: AccessControl.Interface;
}

// Security: a Headless CMS workflow is readable by workflow editors and by those who can read the
// entries of at least one model it is bound to; readers who are not editors get the reader view (no
// routing rules). Model access is evaluated once per model id.
export class CmsWorkflowReadCheck {
    private canEdit: Promise<boolean> | undefined;
    private readonly modelAccess = new Map<string, Promise<boolean>>();

    private constructor(private readonly params: CmsWorkflowReadCheckParams) {}

    static from(params: CmsWorkflowReadCheckParams): CmsWorkflowReadCheck {
        return new CmsWorkflowReadCheck(params);
    }

    async canRead(workflow: WorkflowValues): Promise<boolean> {
        this.canEdit = this.canEdit ?? this.params.permissions.canEdit();
        if (await this.canEdit) {
            return true;
        }
        const modelIds = workflow.models
            .map(namespace => CmsNamespace.parse(namespace)?.modelId ?? null)
            .filter((modelId): modelId is string => !!modelId);
        const access = await Promise.all(
            modelIds.map(modelId => this.canReadModelEntries(modelId))
        );
        return access.some(Boolean);
    }

    private canReadModelEntries(modelId: string): Promise<boolean> {
        let access = this.modelAccess.get(modelId);
        if (!access) {
            access = this.loadModelAccess(modelId);
            this.modelAccess.set(modelId, access);
        }
        return access;
    }

    private async loadModelAccess(modelId: string): Promise<boolean> {
        const model = await this.params.getModel.execute(modelId);
        if (model.isFail()) {
            return false;
        }
        return this.params.accessControl.canAccessEntry({ model: model.value, rwd: "r" });
    }
}
