import { createHasPermission } from "@webiny/app-admin/exports/admin/security.js";
import { FrontendPermissions } from "~/admin/features/permissions/abstractions.js";
import { FRONTEND_PERMISSIONS_SCHEMA } from "~/admin/domain/permissionsSchema.js";

export const HasPermission =
    createHasPermission<typeof FRONTEND_PERMISSIONS_SCHEMA>(FrontendPermissions);
