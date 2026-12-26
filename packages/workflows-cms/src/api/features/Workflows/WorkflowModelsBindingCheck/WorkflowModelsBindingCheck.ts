import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { WorkflowValidationError } from "@webiny/workflows/api/domain/workflow/errors.js";
import { BindableModel } from "~/api/domain/BindableModel.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { WorkflowModelsBindingCheck as Abstraction } from "./abstractions.js";

const MODEL_NOT_FOUND = "Cms/Model/NotFound";
const MODEL_NOT_AUTHORIZED = "Cms/Model/NotAuthorized";

class WorkflowModelsBindingCheckImpl implements Abstraction.Interface {
    public constructor(private getModel: GetModelUseCase.Interface) {}

    public async check(namespaces: string[]): Promise<void> {
        for (const namespaceId of namespaces) {
            const modelId = CmsNamespace.parse(namespaceId)?.modelId ?? null;
            if (!modelId) {
                continue;
            }
            // oxlint-disable-next-line no-await-in-loop -- per-request cached model read, one per bound model.
            const model = await this.getModel.execute(modelId);
            if (model.isFail()) {
                if (model.error.code === MODEL_NOT_FOUND) {
                    throw new WorkflowValidationError(`The model "${modelId}" does not exist.`, {
                        field: "models"
                    });
                }
                if (model.error.code === MODEL_NOT_AUTHORIZED) {
                    throw new WorkflowValidationError(
                        `You don't have access to the model "${modelId}".`,
                        { field: "models" }
                    );
                }
                throw model.error;
            }
            const problem = BindableModel.from(model.value).problem();
            if (problem === "private") {
                throw new WorkflowValidationError(
                    `Cannot bind a workflow to the model "${modelId}" because it is a private model.`,
                    { field: "models" }
                );
            }
            if (problem === "singleton") {
                throw new WorkflowValidationError(
                    `Cannot bind a workflow to the model "${modelId}" because it is a singleton model.`,
                    { field: "models" }
                );
            }
            if (problem === "unpublishable") {
                throw new WorkflowValidationError(
                    `Cannot bind a workflow to the model "${modelId}" because it is marked as unpublishable.`,
                    { field: "models" }
                );
            }
        }
    }
}

export const WorkflowModelsBindingCheck = Abstraction.createImplementation({
    implementation: WorkflowModelsBindingCheckImpl,
    dependencies: [GetModelUseCase]
});
