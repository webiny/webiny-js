import { Result } from "@webiny/feature/api";
import type { WorkflowAiToolInfo } from "~/api/domain/config/types.js";
import { WorkflowAiToolRegistryService } from "~/api/features/aiTools/WorkflowAiToolRegistryService/index.js";
import { WorkflowEditorAccess } from "~/api/features/permissions/WorkflowEditorAccess/index.js";
import { ListWorkflowAiToolsUseCase as UseCase } from "./abstractions.js";

class ListWorkflowAiToolsUseCaseImpl implements UseCase.Interface {
    constructor(
        private editorAccess: WorkflowEditorAccess.Interface,
        private tools: WorkflowAiToolRegistryService.Interface
    ) {}

    async execute(): UseCase.Return {
        const access = await this.editorAccess.check("list AI tools");
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        const rows: WorkflowAiToolInfo[] = this.tools.list().map(tool => {
            return {
                name: tool.name,
                title: tool.title,
                description: tool.description,
                label: tool.label,
                summary: tool.summary,
                changesContent: tool.changesContent ?? false
            };
        });
        rows.sort((a, b) => a.title.localeCompare(b.title) || a.name.localeCompare(b.name));
        return Result.ok(rows);
    }
}

export const ListWorkflowAiToolsUseCase = UseCase.createImplementation({
    implementation: ListWorkflowAiToolsUseCaseImpl,
    dependencies: [WorkflowEditorAccess, WorkflowAiToolRegistryService]
});
