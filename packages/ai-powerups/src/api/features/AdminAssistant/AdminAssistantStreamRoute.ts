import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { toSseFrame } from "@webiny/api-kernel-core";
import type { IHttpRequest } from "@webiny/api-kernel-core";
import type { IHttpResponseBuilder } from "@webiny/api-kernel-core";
import { AdminAssistantUseCase } from "./abstractions.js";
import type { AdminAssistantEvent } from "./events.js";
import { parseChatBody } from "./parseChatBody.js";

const BAD_REQUEST_MESSAGE =
    "Provide a non-empty `prompt`, or a `chatId` with the `approvals` for its paused run.";

/**
 * Frame the feature's events as SSE records. The wire format comes from `api-kernel-core`; which
 * events exist, and what they carry, belongs to the feature, so the mapping lives here.
 */
async function* toSseFrames(events: AsyncIterable<AdminAssistantEvent>): AsyncIterable<string> {
    for await (const event of events) {
        yield toSseFrame(event);
    }
}

/**
 * `POST /stream/ai/admin-assistant`, reported as it works rather than all at once.
 *
 * A separate route rather than a flag on the buffered one: the two have genuinely different response
 * contracts (one JSON object versus an event stream), so a client picks which it wants by the URL it
 * calls, and the buffered route stays available for callers that cannot read a stream.
 *
 * Failures after the first byte cannot become a status code, since the response has already committed
 * to 200, so the use case reports them as `error` events and the stream ends normally.
 */
class AdminAssistantStreamRouteImpl implements HttpRouteHandler.Interface {
    public constructor(private readonly assistant: AdminAssistantUseCase.Interface) {}

    public async handle(
        request: IHttpRequest,
        response: IHttpResponseBuilder
    ): Promise<IHttpResponseBuilder> {
        const parsed = parseChatBody(request.body);

        if (!parsed) {
            return response.status(400).json({ error: BAD_REQUEST_MESSAGE });
        }

        const events = this.assistant.stream(parsed);
        const frames = toSseFrames(events);

        return response.sse(frames);
    }
}

export const AdminAssistantStreamRoute = HttpRouteHandler.createImplementation({
    implementation: AdminAssistantStreamRouteImpl,
    dependencies: [AdminAssistantUseCase]
});

class AdminAssistantStreamRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "admin-assistant-stream";
    readonly method = "POST";
    /*
     * Under `/stream/*` because that prefix is what reaches a transport able to stream. On AWS,
     * CloudFront routes `/stream/*` to the Lambda Function URL origin; everything else goes to API
     * Gateway, which buffers the whole response no matter how the route produced it. A path outside
     * this prefix still works, it just silently arrives all at once.
     */
    readonly path = "/stream/ai/admin-assistant";
    readonly handler = AdminAssistantStreamRoute;
}

/** What the router matches on. Zero dependencies, so building it costs nothing. */
export const AdminAssistantStreamRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: AdminAssistantStreamRouteDefinitionImpl,
    dependencies: []
});
