import { ApiStreamClient } from "@webiny/app/features/apiStreamClient/index.js";
import { readServerSentEvents } from "@webiny/app/features/apiStreamClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { SubmitBugReportGateway as Abstraction } from "./abstractions.js";
import type { BugReportStreamEvent } from "../../shared/types.js";
import type { IBugReportPayload } from "../../shared/types.js";

class SubmitBugReportGatewayImpl implements Abstraction.Interface {
    constructor(private client: ApiStreamClient.Interface) {}

    /*
     * Whatever fails, opening the stream or reading it, leaves as a `GatewayError` with the
     * source's own code and message. An abort does too: the caller owns the signal and checks it.
     */
    async *execute(
        payload: IBugReportPayload,
        signal?: AbortSignal
    ): AsyncGenerator<BugReportStreamEvent> {
        try {
            const response = await this.client.execute({
                path: "/stream/bug-report",
                body: payload,
                signal
            });

            yield* readServerSentEvents<BugReportStreamEvent>(response);
        } catch (error) {
            throw GatewayError.from(error);
        }
    }
}

export const SubmitBugReportGateway = Abstraction.createImplementation({
    implementation: SubmitBugReportGatewayImpl,
    dependencies: [ApiStreamClient]
});
