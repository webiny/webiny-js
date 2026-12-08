import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { AuditLogBeforeCreateHandler } from "./abstractions.js";
import { AuditLogBeforeCreatePayload } from "./abstractions.js";

export class AuditLogBeforeCreateEvent extends DomainEvent<AuditLogBeforeCreatePayload> {
    eventType = "auditLog.beforeCreate" as const;

    getHandlerAbstraction() {
        return AuditLogBeforeCreateHandler;
    }
}
