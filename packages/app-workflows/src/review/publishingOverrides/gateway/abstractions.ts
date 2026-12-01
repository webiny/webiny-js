import { createAbstraction } from "@webiny/feature/admin";
import type { PublishingOverrideDto } from "../dto.js";

export interface IPublishingOverridesGateway {
    // The caller's own rows. Throws a `GraphQLOperationError` for an error envelope.
    list(): Promise<PublishingOverrideDto[]>;
}

export const PublishingOverridesGateway = createAbstraction<IPublishingOverridesGateway>(
    "Workflows/PublishingOverridesGateway"
);

export namespace PublishingOverridesGateway {
    export type Interface = IPublishingOverridesGateway;
}
