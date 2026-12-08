import { AdminBeforeBuild } from "~/abstractions/index.js";
import { GetProjectIdService } from "~/abstractions/index.js";
import { GetProjectInstallationIdService } from "~/abstractions/index.js";
import { GetProjectVersionService } from "~/abstractions/index.js";
import { IsTelemetryEnabled } from "~/abstractions/index.js";
import { globalConfig } from "@webiny/global-config";
import { isCI } from "ci-info";

class SetAdminAppEnvVarsBeforeBuildImpl implements AdminBeforeBuild.Interface {
    constructor(
        private isTelemetryEnabled: IsTelemetryEnabled.Interface,
        private getProjectIdService: GetProjectIdService.Interface,
        private getProjectInstallationIdService: GetProjectInstallationIdService.Interface,
        private getProjectVersionService: GetProjectVersionService.Interface
    ) {}

    async execute() {
        const projectId = await this.getProjectIdService.execute();
        const projectVersion = this.getProjectVersionService.execute();

        const telemetry = await this.isTelemetryEnabled.execute();

        if (projectId) {
            process.env.REACT_APP_WEBINY_PROJECT_ID = projectId;
            process.env.REACT_APP_WCP_PROJECT_ID = projectId;
        }

        if (!("REACT_APP_WEBINY_INSTALLATION_ID" in process.env)) {
            const installationId = this.getProjectInstallationIdService.execute();
            if (installationId) {
                process.env.REACT_APP_WEBINY_INSTALLATION_ID = installationId;
            }
        }

        if (!("REACT_APP_WEBINY_TELEMETRY" in process.env)) {
            process.env.REACT_APP_WEBINY_TELEMETRY = String(telemetry);
        }

        if (!("REACT_APP_WEBINY_TELEMETRY_USER_ID" in process.env)) {
            process.env.REACT_APP_WEBINY_TELEMETRY_USER_ID = globalConfig.get("id");
        }

        if (!("REACT_APP_WEBINY_TELEMETRY_NEW_USER" in process.env)) {
            const newUser = Boolean(globalConfig.get("newUser")).toString();
            process.env.REACT_APP_WEBINY_TELEMETRY_NEW_USER = newUser;
        }

        // Mirror the hosting-type marker set by the CLI bin into the admin bundle, so admin events
        // can be segmented by hosting type the same way CLI events are.
        if (!("REACT_APP_WEBINY_HOSTING_TYPE" in process.env) && process.env.WEBINY_HOSTING_TYPE) {
            process.env.REACT_APP_WEBINY_HOSTING_TYPE = process.env.WEBINY_HOSTING_TYPE;
        }

        if (!("INLINE_RUNTIME_CHUNK" in process.env)) {
            process.env.INLINE_RUNTIME_CHUNK = "true";
        }

        if (!("REACT_APP_IS_CI" in process.env)) {
            process.env.REACT_APP_IS_CI = Boolean(isCI).toString();
        }

        if (!("REACT_APP_WEBINY_VERSION" in process.env)) {
            process.env.REACT_APP_WEBINY_VERSION = projectVersion;
        }
    }
}

export const SetAdminAppEnvVarsBeforeBuild = AdminBeforeBuild.createImplementation({
    implementation: SetAdminAppEnvVarsBeforeBuildImpl,
    dependencies: [
        IsTelemetryEnabled,
        GetProjectIdService,
        GetProjectInstallationIdService,
        GetProjectVersionService
    ]
});
