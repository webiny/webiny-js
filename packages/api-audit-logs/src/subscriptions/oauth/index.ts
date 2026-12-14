import type { Container } from "@webiny/di";
import { OAuthAuditRecorder } from "./OAuthAuditRecorder.js";
import { AuditLogGrantAfterApproveHandler } from "./handlers/AuditLogGrantAfterApproveHandler.js";
import { AuditLogGrantAfterRevokeHandler } from "./handlers/AuditLogGrantAfterRevokeHandler.js";
import { AuditLogGrantAfterTenantRemoveHandler } from "./handlers/AuditLogGrantAfterTenantRemoveHandler.js";

export const createOAuthHooks = (container: Container) => {
    container.register(OAuthAuditRecorder);
    container.register(AuditLogGrantAfterApproveHandler);
    container.register(AuditLogGrantAfterRevokeHandler);
    container.register(AuditLogGrantAfterTenantRemoveHandler);
};
