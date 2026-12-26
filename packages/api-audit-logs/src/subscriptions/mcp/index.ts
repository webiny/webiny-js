import type { Container } from "@webiny/di";
import { AuditLogMcpToolAfterCallHandler } from "./handlers/AuditLogMcpToolAfterCallHandler.js";

export const createMcpHooks = (container: Container) => {
    container.register(AuditLogMcpToolAfterCallHandler);
};
