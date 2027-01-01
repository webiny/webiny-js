import { Result } from "@webiny/feature/api";
import type { GenericRecord } from "@webiny/api/types.js";
import { Logger } from "~/features/logger/index.js";
import { WebsocketsSendToTenantUseCase } from "./abstractions.js";

/**
 * The default when no websockets package is installed, as `NullSendToIdentityUseCase` is for the
 * messages to one identity.
 */
class NullSendToTenantUseCaseImpl implements WebsocketsSendToTenantUseCase.Interface {
    constructor(private readonly logger: Logger.Interface) {}

    async execute(
        data: WebsocketsSendToTenantUseCase.Data<GenericRecord>
    ): WebsocketsSendToTenantUseCase.Return {
        this.logger.debug(
            { action: data.action },
            "No websockets package registered; message not sent."
        );
        return Result.ok();
    }
}

export const NullSendToTenantUseCase = WebsocketsSendToTenantUseCase.createImplementation({
    implementation: NullSendToTenantUseCaseImpl,
    dependencies: [Logger]
});
