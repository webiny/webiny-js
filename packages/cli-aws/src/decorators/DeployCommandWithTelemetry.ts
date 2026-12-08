import { isEnabled as globalIsTelemetryEnabled } from "@webiny/telemetry/cli.js";
import { sendEvent as telemetrySendEvent } from "@webiny/telemetry/cli.js";
import { CliCommandFactory } from "@webiny/cli-core/abstractions/index.js";
import { GetProjectSdkService } from "@webiny/cli-core/abstractions/index.js";
import { IDeployCommandParams } from "@webiny/cli-core/features/DeployCommand/index.js";
import { GracefulError } from "@webiny/project";

const isDeployCommand = (
    command: CliCommandFactory.CommandDefinition<any>
): command is CliCommandFactory.CommandDefinition<IDeployCommandParams> => {
    return command.name === "deploy";
};

export class DeployCommandWithTelemetry<TParams> implements CliCommandFactory.Interface<TParams> {
    constructor(
        private getProjectSdkService: GetProjectSdkService.Interface,
        private decoratee: CliCommandFactory.Interface<TParams>
    ) {}

    async execute() {
        const command = await this.decoratee.execute();

        if (!isDeployCommand(command)) {
            return command;
        }

        if (!globalIsTelemetryEnabled()) {
            return command;
        }

        const projectSdk = await this.getProjectSdkService.execute();
        const projectSdkTelemetryEnabled = await projectSdk.isTelemetryEnabled();
        if (!projectSdkTelemetryEnabled) {
            return command;
        }

        const deployCommand = command as CliCommandFactory.CommandDefinition<IDeployCommandParams>;
        const originalCommandHandler = deployCommand.handler;

        deployCommand.handler = async (params: IDeployCommandParams) => {
            if ("app" in params) {
                const telemetryProperties = {
                    app: params.app || "unknown",
                    env: params.env || "unknown",
                    variant: params.variant || "unknown",
                    region: params.region || "unknown",
                    commandParams: JSON.stringify(params)
                };

                try {
                    await this.sendEvent("cli-pulumi-command-deploy-start", telemetryProperties);

                    const result = await originalCommandHandler(params);

                    await this.sendEvent("cli-pulumi-command-deploy-end", telemetryProperties);

                    return result;
                } catch (e) {
                    const event =
                        e instanceof GracefulError
                            ? "cli-pulumi-command-deploy-error-graceful"
                            : "cli-pulumi-command-deploy-error";

                    await this.sendEvent(event, {
                        ...telemetryProperties,
                        errorMessage: e.message,
                        errorStack: e.stack
                    });

                    throw e;
                }
            }

            const telemetryProperties = {
                env: params.env || "unknown",
                variant: params.variant || "unknown",
                region: params.region || "unknown",
                commandParams: JSON.stringify(params)
            };

            try {
                await this.sendEvent("cli-project-deploy-start", telemetryProperties);
                const result = await originalCommandHandler(params);
                await this.sendEvent("cli-project-deploy-end", telemetryProperties);
                return result;
            } catch (e) {
                const event =
                    e instanceof GracefulError
                        ? "cli-project-deploy-error-graceful"
                        : "cli-project-deploy-error";

                await this.sendEvent(event, {
                    ...telemetryProperties,
                    errorMessage: e.message,
                    errorStack: e.stack
                });

                throw e;
            }
        };

        return command;
    }

    private sendEvent(event: string, properties: Record<string, any> = {}) {
        return telemetrySendEvent({
            event,
            properties
        });
    }
}

export const deployCommandWithTelemetry = CliCommandFactory.createDecorator({
    decorator: DeployCommandWithTelemetry,
    dependencies: [GetProjectSdkService]
});
