import path from "path";
import { Container } from "@webiny/di";
import { argvParserService } from "./services/index.js";
import { cliParamsService } from "./services/index.js";
import { commandsRegistryService } from "./services/index.js";
import { defaultAppsService } from "./services/index.js";
import { getArgvService } from "./services/index.js";
import { getCliRunnerService } from "./services/index.js";
import { getIsCiService } from "./services/index.js";
import { getProjectSdkService } from "./services/index.js";
import { globalOptionsRegistryService } from "./services/index.js";
import { loggerService } from "./services/index.js";
import { runCliRunnerService } from "./services/index.js";
import { stdioService } from "./services/index.js";
import { uiService } from "./services/index.js";

import { aboutCommand } from "./features/index.js";
import { buildCommand } from "./features/index.js";
import { configCommand } from "./features/index.js";
import { disableTelemetryCommand } from "./features/index.js";
import { enableTelemetryCommand } from "./features/index.js";
import { extensionCommand } from "./features/index.js";
import { isCi } from "./features/index.js";
import { linkProjectCommand } from "./features/index.js";
import { loginCommand } from "./features/index.js";
import { logLevelGlobalOption } from "./features/index.js";
import { logoutCommand } from "./features/index.js";
import { missingFilesInBuildGracefulErrorHandler } from "./features/index.js";
import { showLogsGlobalOption } from "./features/index.js";
import { stackTraceGlobalOption } from "./features/index.js";
import { syncDepsCommand } from "./features/index.js";
import { traceGlobalOption } from "./features/index.js";
import { UpgradeCommandFeature } from "./features/index.js";
import { verifyDepsCommand } from "./features/index.js";
import { whoAmICommand } from "./features/index.js";

import chalk from "chalk";
import { CliParamsService } from "~/abstractions/index.js";
import { GetArgvService } from "~/abstractions/index.js";
import { GetProjectSdkService } from "~/abstractions/index.js";
import { UiService } from "~/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import { toImportSpecifier } from "@webiny/project";
import { traceAsync } from "@webiny/project/utils/trace/index.js";
import { commandsWithGracefulErrorHandling } from "./decorators/index.js";
import { CliCommand } from "~/extensions/index.js";

const { bgYellow, bold } = chalk;

export const createCliContainer = async (
    params: CliParamsService.Params,
    register?: (container: Container) => void
) => {
    const container = new Container();

    // Core commands.
    container.register(aboutCommand).inSingletonScope();
    container.register(buildCommand).inSingletonScope();
    container.register(configCommand).inSingletonScope();
    container.register(enableTelemetryCommand).inSingletonScope();
    container.register(disableTelemetryCommand).inSingletonScope();
    container.register(extensionCommand).inSingletonScope();
    container.register(syncDepsCommand).inSingletonScope();
    container.register(verifyDepsCommand).inSingletonScope();
    container.register(isCi).inSingletonScope();
    UpgradeCommandFeature.register(container);

    container.register(linkProjectCommand).inSingletonScope();
    container.register(loginCommand).inSingletonScope();
    container.register(logoutCommand).inSingletonScope();
    container.register(whoAmICommand).inSingletonScope();

    // Graceful error handlers.
    container.register(missingFilesInBuildGracefulErrorHandler).inSingletonScope();

    // Global options.
    container.register(showLogsGlobalOption).inSingletonScope();
    container.register(logLevelGlobalOption).inSingletonScope();
    container.register(stackTraceGlobalOption).inSingletonScope();
    container.register(traceGlobalOption).inSingletonScope();

    // Services.
    container.register(argvParserService).inSingletonScope();
    container.register(cliParamsService).inSingletonScope();
    container.register(commandsRegistryService).inSingletonScope();
    container.register(defaultAppsService).inSingletonScope();
    container.register(getArgvService).inSingletonScope();
    container.register(getCliRunnerService).inSingletonScope();
    container.register(getIsCiService).inSingletonScope();
    container.register(globalOptionsRegistryService).inSingletonScope();
    container.register(getProjectSdkService).inSingletonScope();
    container.register(loggerService).inSingletonScope();
    container.register(runCliRunnerService).inSingletonScope();
    container.register(stdioService).inSingletonScope();
    container.register(uiService).inSingletonScope();

    // Allow hosting-specific registrations (e.g. cli-aws, cli-server).
    register?.(container);

    // Extensions.
    const ui = container.resolve(UiService);

    try {
        // Immediately set CLI instance params via the `CliParamsService`.
        container.resolve(CliParamsService).set(params);

        const getProjectSdk = container.resolve(GetProjectSdkService);
        const projectSdk = await traceAsync("initialize project SDK", () =>
            getProjectSdk.execute()
        );

        const projectConfig = await traceAsync("get project config", () => {
            return projectSdk.getProjectConfig({
                tags: { runtimeContext: "cli" }
            });
        });

        await traceAsync("validate project config", () => {
            return projectSdk.validateProjectConfig(projectConfig);
        });

        const project = projectSdk.getProject();

        const importFromPath = async (filePath: string) => {
            let importPath: string;
            if (filePath.startsWith("/extensions/")) {
                // Resolve from project root.
                importPath = project.paths.rootFolder.join(filePath).toString();
            } else {
                // Treat as absolute path.
                importPath = filePath;
            }

            const exportName = path.basename(filePath).replace(path.extname(filePath), "");

            const importedModule = await import(toImportSpecifier(importPath));

            // Support both default and named exports.
            // Check for 'default' property existence rather than truthiness.
            return (
                ("default" in importedModule && importedModule.default) ||
                importedModule[exportName]
            );
        };

        const commands = projectConfig.extensionsByType(CliCommand);
        await traceAsync("import project CLI commands", async () => {
            for (const command of commands) {
                const commandImplementation = await importFromPath(command.params.src);

                container.register(commandImplementation).inSingletonScope();
            }
        });
    } catch (error) {
        let realError = error;
        if (error.cause) {
            realError = error.cause as Error;
        }

        ui.error(realError.message);

        const argv = container.resolve(GetArgvService).execute();
        if (argv.showStackTrace && realError.stack) {
            ui.emptyLine();
            ui.debug("Stack trace:");
            ui.text(realError.stack);
        }

        if (error && error instanceof GracefulError) {
            ui.emptyLine();
            ui.text(bgYellow(bold("💡 How can I resolve this?")));
            ui.text(error.message);
        }

        process.exit(1);
    }

    // Decorators (must be registered after all commands).
    container.registerDecorator(commandsWithGracefulErrorHandling);

    return container;
};
