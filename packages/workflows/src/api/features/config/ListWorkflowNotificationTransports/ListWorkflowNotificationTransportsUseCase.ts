import { Result } from "@webiny/feature/api";
import type { NotificationTransportInfo } from "~/api/domain/notifications/types.js";
import { WorkflowEditorAccess } from "~/api/features/permissions/WorkflowEditorAccess/index.js";
import { NotificationTransport } from "~/api/features/notifications/NotificationTransport/index.js";
import { ListWorkflowNotificationTransportsUseCase as UseCase } from "./abstractions.js";

class ListWorkflowNotificationTransportsUseCaseImpl implements UseCase.Interface {
    constructor(
        private editorAccess: WorkflowEditorAccess.Interface,
        private transports: NotificationTransport.Interface[]
    ) {}

    async execute(): UseCase.Return {
        const access = await this.editorAccess.check("list notification transports");
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        // One row per id: the last registration overrides, as when notifying (the Map keeps the
        // first registration's position and the last one's value).
        const registered = new Map(this.transports.map(transport => [transport.id, transport]));
        const rows: NotificationTransportInfo[] = Array.from(registered.values()).map(transport => {
            return {
                id: transport.id,
                title: transport.title,
                description: transport.description ?? null
            };
        });
        rows.sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
        return Result.ok(rows);
    }
}

export const ListWorkflowNotificationTransportsUseCase = UseCase.createImplementation({
    implementation: ListWorkflowNotificationTransportsUseCaseImpl,
    dependencies: [WorkflowEditorAccess, [NotificationTransport, { multiple: true }]]
});
