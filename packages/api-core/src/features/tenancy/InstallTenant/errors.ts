import { BaseError } from "@webiny/feature/api";

type InstallTenantErrorData = {
    reason: string;
    failedApp: string;
    installedApps: string[];
    cause?: Error;
};

export class InstallTenantError extends BaseError<InstallTenantErrorData> {
    override readonly code = "Tenancy/Tenant/InstallFailed" as const;

    constructor(data: InstallTenantErrorData) {
        super({
            message: "Installation failed",
            data
        });
    }
}

type InstallationDependencyErrorData = {
    reason: string;
};

export class InstallationDependencyError extends BaseError<InstallationDependencyErrorData> {
    override readonly code = "Tenancy/Tenant/InstallationDependency" as const;

    constructor(data: InstallationDependencyErrorData) {
        super({
            message: `Installation dependency error: ${data.reason}`,
            data
        });
    }
}
