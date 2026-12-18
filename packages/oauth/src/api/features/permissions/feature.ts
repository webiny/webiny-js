import { createPermissionsFeature } from "@webiny/api-core/features/security/permissions/index.js";
import { OAUTH_PERMISSIONS_SCHEMA } from "~/api/permissions.js";
import { OAuthPermissions } from "./abstractions.js";

export const OAuthPermissionsFeature = createPermissionsFeature(
    OAUTH_PERMISSIONS_SCHEMA,
    OAuthPermissions
);
