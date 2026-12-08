import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { HttpStreamBody } from "@webiny/api-kernel-core";
import { invokeHttpRoute } from "@webiny/api-kernel-core";
import type { IHttpRequest } from "@webiny/api-kernel-core";
import type { IHttpResponse } from "@webiny/api-kernel-core";
import { Ai } from "@webiny/api-core/features/ai/index.js";
import { AiImageEnrichmentStreamRoute } from "~/api/features/AiImageEnrichment/AiImageEnrichmentStreamRoute.js";
import { AiImageEnrichmentStreamRouteDefinition } from "~/api/features/AiImageEnrichment/AiImageEnrichmentStreamRoute.js";
import { ApplyImageEnrichmentUseCase } from "~/api/features/AiImageEnrichment/abstractions.js";
import { PrepareImageEnrichmentUseCase } from "~/api/features/AiImageEnrichment/abstractions.js";
import type { IPreparedImageEnrichment } from "~/api/features/AiImageEnrichment/abstractions.js";
import { EnrichmentCapabilityDisabledError } from "~/api/features/AiImageEnrichment/errors.js";
import { EnrichmentFileNotFoundError } from "~/api/features/AiImageEnrichment/errors.js";
import { EnrichmentNoProviderError } from "~/api/features/AiImageEnrichment/errors.js";
import { EnrichmentNotAnImageError } from "~/api/features/AiImageEnrichment/errors.js";

const prepared: IPreparedImageEnrichment = {
    fileId: "file-1",
    imageBase64: "aGVsbG8=",
    imageMediaType: "image/png",
    model: "anthropic/claude-sonnet-4-5",
    prompt: "Describe this image.",
    connection: { sdkName: "anthropic", apiKey: "key" }
};

function request(fileId = "file-1"): IHttpRequest {
    return {
        method: "POST",
        path: `/stream/fm/files/${fileId}/enrich`,
        headers: {},
        query: {},
        pathParameters: { fileId },
        body: undefined
    };
}

async function* partials(values: any[]) {
    for (const value of values) {
        yield value;
    }
}

/** Drain a streaming response into the parsed SSE event objects it emitted. */
async function collectEvents(response: IHttpResponse) {
    expect(HttpStreamBody.is(response.body)).toBe(true);
    const text = new TextDecoder().decode(await (response.body as HttpStreamBody).collect());

    return text
        .split("\n\n")
        .filter(Boolean)
        .map(record => JSON.parse(record.replace(/^data: /, "")));
}

/** Error responses go through the builder's `json()`, which serializes eagerly. */
function errorBody(response: IHttpResponse) {
    return JSON.parse(response.body as string);
}

describe("AiImageEnrichmentStreamRoute", () => {
    let container: Container;
    let route: HttpRouteHandler.Interface;
    let prepare: { execute: Mock };
    let apply: { execute: Mock };
    let ai: { streamText: Mock };

    beforeEach(() => {
        prepare = { execute: vi.fn().mockResolvedValue(Result.ok(prepared)) };
        apply = {
            execute: vi.fn().mockImplementation(async (params: any) => Result.ok({ ...params }))
        };
        ai = {
            streamText: vi.fn().mockResolvedValue({
                partialOutputStream: partials([
                    { tags: ["cat"] },
                    { tags: ["cat", "sofa"], description: "A cat" },
                    { tags: ["cat", "sofa"], description: "A cat on a sofa." }
                ])
            })
        };

        container = new Container();
        container.registerInstance(PrepareImageEnrichmentUseCase, prepare as any);
        container.registerInstance(ApplyImageEnrichmentUseCase, apply as any);
        container.registerInstance(Ai, ai as any);

        route = container.resolveImplementation(AiImageEnrichmentStreamRoute);
    });

    it("should be a POST route with a file-scoped path", () => {
        // The definition is what the router matches on; it has no dependencies, so building it
        // costs nothing and never touches the route itself.
        const definition = new AiImageEnrichmentStreamRouteDefinition();

        expect(definition.method).toBe("POST");
        expect(definition.path).toBe("/stream/fm/files/:fileId/enrich");
    });

    it("should respond with SSE headers that defeat proxy buffering", async () => {
        const response = await invokeHttpRoute(route, request());

        expect(response.statusCode).toBe(200);
        expect(response.headers?.["content-type"]).toBe("text/event-stream");
        // `no-transform` is what stops CloudFront compressing (and thus buffering) the body.
        expect(response.headers?.["cache-control"]).toContain("no-transform");
        expect(response.headers?.["x-accel-buffering"]).toBe("no");
    });

    it("should stream start, each partial, and done", async () => {
        const events = await collectEvents(await invokeHttpRoute(route, request()));

        expect(events[0]).toEqual({
            type: "start",
            fileId: "file-1",
            model: "anthropic/claude-sonnet-4-5"
        });
        expect(events.slice(1, 4)).toEqual([
            { type: "partial", tags: ["cat"], description: "" },
            { type: "partial", tags: ["cat", "sofa"], description: "A cat" },
            { type: "partial", tags: ["cat", "sofa"], description: "A cat on a sofa." }
        ]);
        expect(events[4]).toEqual({
            type: "done",
            fileId: "file-1",
            tags: ["cat", "sofa"],
            description: "A cat on a sofa."
        });
    });

    it("should NOT persist anything — the route only proposes", async () => {
        await collectEvents(await invokeHttpRoute(route, request()));

        expect(apply.execute).not.toHaveBeenCalled();
    });

    it("should drop empty tags, which mid-stream mean an entry not yet written into", async () => {
        ai.streamText.mockResolvedValue({
            partialOutputStream: partials([{ tags: ["webiny", ""] }, { tags: ["webiny", "aws"] }])
        });

        const events = await collectEvents(await invokeHttpRoute(route, request()));

        expect(events[1]).toEqual({ type: "partial", tags: ["webiny"], description: "" });
    });

    it("should tolerate holes in a partial tag array", async () => {
        ai.streamText.mockResolvedValue({
            partialOutputStream: partials([{ tags: ["cat", undefined] }, { tags: ["cat", "sofa"] }])
        });

        const events = await collectEvents(await invokeHttpRoute(route, request()));

        expect(events[1]).toEqual({ type: "partial", tags: ["cat"], description: "" });
    });

    it("should not start the AI call until preparation succeeded", async () => {
        prepare.execute.mockResolvedValue(Result.fail(new EnrichmentFileNotFoundError("nope")));

        await invokeHttpRoute(route, request("nope"));

        expect(ai.streamText).not.toHaveBeenCalled();
    });

    describe("failures detectable before the stream opens", () => {
        it("should answer 404 for a missing file", async () => {
            prepare.execute.mockResolvedValue(Result.fail(new EnrichmentFileNotFoundError("nope")));

            const response = await invokeHttpRoute(route, request("nope"));

            expect(response.statusCode).toBe(404);
            expect(HttpStreamBody.is(response.body)).toBe(false);
            expect(errorBody(response).code).toBe("AiPowerUps/ImageEnrichment/FileNotFound");
        });

        it("should answer 400 for a non-image", async () => {
            prepare.execute.mockResolvedValue(
                Result.fail(new EnrichmentNotAnImageError("application/pdf"))
            );

            const response = await invokeHttpRoute(route, request());

            expect(response.statusCode).toBe(400);
            expect(errorBody(response).code).toBe("AiPowerUps/ImageEnrichment/NotAnImage");
        });

        it("should answer 500 when no AI provider is configured", async () => {
            prepare.execute.mockResolvedValue(Result.fail(new EnrichmentNoProviderError()));

            const response = await invokeHttpRoute(route, request());

            expect(response.statusCode).toBe(500);
            expect(errorBody(response).code).toBe("AiPowerUps/ImageEnrichment/NoAiProvider");
        });

        it("should answer 409, not 500, when image enrichment is switched off", async () => {
            prepare.execute.mockResolvedValue(
                Result.fail(new EnrichmentCapabilityDisabledError("switched off"))
            );

            const response = await invokeHttpRoute(route, request());

            expect(response.statusCode).toBe(409);
            expect(errorBody(response).code).toBe("AiPowerUps/ImageEnrichment/CapabilityDisabled");
        });

        it("should answer 400 when no file ID was matched", async () => {
            const response = await invokeHttpRoute(route, { ...request(), pathParameters: {} });

            expect(response.statusCode).toBe(400);
        });
    });

    describe("failures after the stream opened", () => {
        it("should emit an error event when the AI call throws", async () => {
            ai.streamText.mockRejectedValue(new Error("rate limited"));

            const events = await collectEvents(await invokeHttpRoute(route, request()));

            expect(events[0].type).toBe("start");
            expect(events[1]).toEqual({
                type: "error",
                message: "AI enrichment failed: rate limited"
            });
            expect(apply.execute).not.toHaveBeenCalled();
        });

        /*
         * What the AI SDK actually does. `streamText` never rejects on a provider error: it hands
         * the error to `onError` and ends the stream. Mocking a rejection, as the test above does,
         * hid that the route turned an overloaded provider into a `done` with nothing in it.
         */
        it("should emit an error event when the provider fails mid-stream", async () => {
            ai.streamText.mockImplementation(async (params: any) => {
                const overloaded = new Error("Overloaded");

                async function* failingStream() {
                    yield { tags: [] };
                    params.onError({ error: overloaded });
                }

                return { partialOutputStream: failingStream() };
            });

            const response = await invokeHttpRoute(route, request());
            const events = await collectEvents(response);
            const last = events.at(-1);
            const sentDone = events.some(e => e.type === "done");

            expect(last).toEqual({
                type: "error",
                message: "AI enrichment failed: Overloaded"
            });
            expect(sentDone).toBe(false);
        });

        it("should emit no done event after an error", async () => {
            ai.streamText.mockRejectedValue(new Error("boom"));

            const events = await collectEvents(await invokeHttpRoute(route, request()));

            expect(events.some(e => e.type === "done")).toBe(false);
        });
    });
});
