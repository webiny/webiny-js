import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ApiStreamClient } from "@webiny/app/features/apiStreamClient/index.js";
import { ApiStreamRequestError } from "@webiny/app/features/apiStreamClient/index.js";
import { SubmitBugReportGateway as GatewayAbstraction } from "~/admin/gateway/abstractions.js";
import { SubmitBugReportGateway } from "~/admin/gateway/SubmitBugReportGateway.js";
import { buildPayload } from "./buildPayload.js";

function setup(execute: ApiStreamClient.Interface["execute"]) {
    const container = new Container();
    container.registerInstance(ApiStreamClient, { execute });
    container.register(SubmitBugReportGateway);
    return container.resolve(GatewayAbstraction);
}

function streamOf(lines: string): Response {
    return new Response(
        new ReadableStream({
            start(controller) {
                controller.enqueue(new TextEncoder().encode(lines));
                controller.close();
            }
        })
    );
}

async function drain(gateway: GatewayAbstraction.Interface) {
    const events: GatewayAbstraction.Event[] = [];
    for await (const event of gateway.execute(buildPayload())) {
        events.push(event);
    }
    return events;
}

describe("SubmitBugReportGateway", () => {
    it("yields the events the API streams", async () => {
        const gateway = setup(async () =>
            streamOf('data: {"type":"drafting"}\n\ndata: {"type":"filed","url":"https://x/1"}\n\n')
        );

        const events = await drain(gateway);

        expect(events.map(event => event.type)).toEqual(["drafting", "filed"]);
    });

    it("throws a GatewayError with the API's code and message when the stream is refused", async () => {
        const gateway = setup(async () => {
            throw new ApiStreamRequestError(
                "Not allowed to report bugs.",
                403,
                "BugReport/NotAuthorized"
            );
        });

        const error = await drain(gateway).catch(error => error);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("BugReport/NotAuthorized");
        expect(error.message).toBe("Not allowed to report bugs.");
    });

    it("throws a GatewayError with the default code when the stream breaks mid-read", async () => {
        const gateway = setup(
            async () =>
                new Response(
                    new ReadableStream({
                        start(controller) {
                            controller.error(new Error("Connection reset."));
                        }
                    })
                )
        );

        const error = await drain(gateway).catch(error => error);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Connection reset.");
    });
});
