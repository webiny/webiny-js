import { ApiAfterDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { AutoInstall } from "@webiny/project-extensions-aws/extensions/index.js";
import { EnvVar } from "@webiny/project/extensions/index.js";
import { GracefulError } from "@webiny/project";
import { UiService } from "@webiny/project/abstractions/services/UiService.js";
import { LoggerService } from "@webiny/project/abstractions/services/LoggerService.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { ApiGqlClient } from "@webiny/project-extensions-aws/abstractions/ApiGqlClient.js";

/**
 * Set by an IdP that creates the first admin user at install (Cognito, SelfHostedAuth), naming
 * its API-side `AppInstaller`. External IdPs (Okta, Auth0) don't set it: their users are created
 * on first login.
 */
const AUTH_INSTALLER_APP_NAME_VAR = "REACT_APP_AUTH_INSTALLER_APP_NAME";

const CONFIG_FILE = "webiny.config.tsx";

const IS_INSTALLED_QUERY = `
    query IsSystemInstalled {
        system {
            isSystemInstalled {
                data
                error {
                    message
                    code
                }
            }
        }
    }
`;

const INSTALL_MUTATION = `
    mutation InstallSystem($installationInput: JSON!) {
        system {
            installSystem(installationInput: $installationInput) {
                data
                error {
                    message
                    code
                }
            }
        }
    }
`;

interface IsInstalledResponse {
    system: {
        isSystemInstalled: {
            data: boolean;
            error?: {
                message: string;
                code: string;
            };
        };
    };
}

interface InstallResponse {
    system: {
        installSystem: {
            data: boolean;
            error?: {
                message: string;
                code: string;
            };
        };
    };
}

export interface AutoInstallAdminUser {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
}

export interface InstallationInputItem {
    app: string;
    data: AutoInstallAdminUser;
}

/**
 * Builds the `installSystem` input. A user is created only when the IdP has a user installer
 * and `adminUser` is given; with neither, only the always-run installers run. Any other
 * combination is a config mistake, and throws a `GracefulError`.
 */
export const buildInstallationInput = (
    installerApp: string | undefined,
    adminUser: AutoInstallAdminUser | undefined
): InstallationInputItem[] => {
    if (installerApp && adminUser) {
        return [{ app: installerApp, data: adminUser }];
    }

    if (installerApp) {
        throw GracefulError.from(
            new Error(`Cannot auto-install without an admin user for "${installerApp}".`),
            [
                "The %s identity provider creates the first admin user at install.",
                "",
                "Add %s to %s in your %s config file."
            ].join("\n"),
            installerApp,
            "adminUser",
            "<Project.AutoInstall />",
            CONFIG_FILE
        );
    }

    if (adminUser) {
        throw GracefulError.from(
            new Error("Cannot auto-install with an admin user for this identity provider."),
            [
                "The project's identity provider doesn't create users at install: they are created on first login.",
                "",
                "Remove %s from %s in your %s config file."
            ].join("\n"),
            "adminUser",
            "<Project.AutoInstall />",
            CONFIG_FILE
        );
    }

    return [];
};

export class AutoInstallAfterApiDeployImpl implements ApiAfterDeploy.Interface {
    constructor(
        private apiGqlClient: ApiGqlClient.Interface,
        private ui: UiService.Interface,
        private getProjectConfig: GetProjectConfigService.Interface,
        private logger: LoggerService.Interface
    ) {}

    async execute(params: ApiAfterDeploy.Params): Promise<void> {
        if (params.preview) {
            // Skip auto-install on preview deployments
            return;
        }

        const projectConfig = await this.getProjectConfig.execute();
        const [autoInstall] = projectConfig.extensionsByType(AutoInstall);

        if (!autoInstall) {
            return;
        }

        const installerApp = projectConfig
            .extensionsByType(EnvVar)
            .find(ext => ext.params.varName === AUTH_INSTALLER_APP_NAME_VAR)?.params.value;
        const adminUser = autoInstall.params.adminUser;

        // Built before any API call, so a config mistake fails without touching the system.
        const installationInput = buildInstallationInput(installerApp, adminUser);

        // Check if system is already installed
        this.ui.info("Checking if system is already installed...");

        try {
            const isInstalledResponse = await this.apiGqlClient.query<IsInstalledResponse>({
                query: IS_INSTALLED_QUERY
            });

            if (isInstalledResponse.data?.system.isSystemInstalled.data === true) {
                this.ui.info("System is already installed, skipping auto-install.");
                return;
            }
        } catch (error: any) {
            this.logger.error("Failed to check installation status", { error });
            this.ui.warning(`Could not check installation status: ${error.message}`);
            return;
        }

        this.ui.info("Auto-installing...");

        const installResponse = await this.apiGqlClient.mutation<InstallResponse>({
            mutation: INSTALL_MUTATION,
            variables: { installationInput }
        });

        if (installResponse.data?.system.installSystem.error) {
            const { message, code } = installResponse.data.system.installSystem.error;
            this.logger.error("Installation failed", { message, code });
            this.ui.error(`Installation failed: ${message} (${code})`);
            throw new Error(message);
        }

        this.ui.success("System installed successfully!");

        if (!adminUser) {
            this.ui.info("Users are created on first login through your identity provider.");
            return;
        }

        this.ui.info("Admin credentials:");
        this.ui.info(` Email: ${adminUser.email}`);
        this.ui.info(` Password: ${adminUser.password}`);
    }
}

export const AutoInstallAfterApiDeploy = ApiAfterDeploy.createImplementation({
    implementation: AutoInstallAfterApiDeployImpl,
    dependencies: [ApiGqlClient, UiService, GetProjectConfigService, LoggerService]
});
