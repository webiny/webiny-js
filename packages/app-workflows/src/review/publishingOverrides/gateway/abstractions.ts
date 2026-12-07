import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { PublishingOverrideDto } from "../dto.js";

export interface IPublishingOverridesGateway {
    // The caller's own rows. Throws only `GatewayError`, with the API's code, message and data.
    list(): Promise<PublishingOverrideDto[]>;
}

export const PublishingOverridesGateway = createAbstraction<IPublishingOverridesGateway>(
    "Workflows/PublishingOverridesGateway"
);

export namespace PublishingOverridesGateway {
    export type Interface = IPublishingOverridesGateway;
    export type Error = GatewayError;
}
