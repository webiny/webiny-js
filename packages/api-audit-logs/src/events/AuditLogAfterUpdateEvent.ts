import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { AuditLogAfterUpdateHandler } from "./abstractions.js";
import { AuditLogAfterUpdatePayload } from "./abstractions.js";

export class AuditLogAfterUpdateEvent extends DomainEvent<AuditLogAfterUpdatePayload> {
    eventType = "auditLog.afterUpdate" as const;

    getHandlerAbstraction() {
        return AuditLogAfterUpdateHandler;
    }
}
