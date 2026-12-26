import { createPermissionsFeature } from "@webiny/api-core/features/security/permissions/index.js";
import { ACTIVITY_LOG_PERMISSIONS_SCHEMA } from "~/api/domain/permissionsSchema.js";
import { ActivityLogPermissions } from "./abstractions.js";

export const ActivityLogPermissionsFeature = createPermissionsFeature(
    ACTIVITY_LOG_PERMISSIONS_SCHEMA,
    ActivityLogPermissions
);
