import { ApiStreamClient } from "@webiny/app/exports/admin.js";
import { readServerSentEvents } from "@webiny/app/exports/admin.js";
import { ApiStreamRequestError } from "@webiny/app/features/apiStreamClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ReenrichFileGateway as GatewayAbstraction } from "./abstractions.js";
import type { EnrichmentStreamEvent } from "./abstractions.js";
import type { IReenrichFileOptions } from "./abstractions.js";

class ReenrichFileGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: ApiStreamClient.Interface) {}

    async *execute(
        fileId: string,
        options: IReenrichFileOptions = {}
    ): AsyncGenerator<EnrichmentStreamEvent> {
        try {
            const response = await this.client.execute({
                path: `/stream/fm/files/${encodeURIComponent(fileId)}/enrich`,
                signal: options.signal
            });

            yield* readServerSentEvents<EnrichmentStreamEvent>(response);
        } catch (error) {
            throw toGatewayError(error);
        }
    }
}

function toGatewayError(error: unknown): unknown {
    // The caller aborted the stream itself: that is not a failure of the source, so it stays the
    // `AbortError` the caller recognizes.
    if (error instanceof DOMException && error.name === "AbortError") {
        return error;
    }

    if (error instanceof ApiStreamRequestError) {
        return new GatewayError({
            code: error.code,
            message: error.message,
            data: { statusCode: error.statusCode }
        });
    }

    return GatewayError.from(error);
}

export const ReenrichFileGateway = GatewayAbstraction.createImplementation({
    implementation: ReenrichFileGatewayImpl,
    dependencies: [ApiStreamClient]
});
