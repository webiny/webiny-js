import { createUsePermissions } from "@webiny/app-admin/exports/admin/security.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";

export const usePermissions = createUsePermissions(NavigationMenuPermissions);
