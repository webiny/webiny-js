import { gunzipSync } from "node:zlib";
import { afterAll } from "vitest";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { HttpStreamBody } from "@webiny/api-kernel-core";
import { SchedulerService } from "@webiny/api-scheduler/shared/abstractions.js";
import { ObjectStorage } from "@webiny/api-object-storage";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { BuildParams } from "@webiny/api-core/features/buildParams/index.js";
import { TaskService } from "@webiny/background-tasks/api/domain/TaskService.js";
import { createRouteExtension } from "./support/createRouteExtension.js";
import { createWorkers } from "./support/createWorkers.js";
import type { TestWorkers } from "./support/createWorkers.js";

const ROUTES_WITHOUT_ANSWER = new Promise<never>(() => {});

const messageOf = (work: Promise<unknown>): Promise<string> => {
    return work.then(
        () => "worked",
        error => error.message
    );
};

class ServicesRoute implements HttpRouteHandler.Interface {
    constructor(
        private readonly tasks: TaskService.Interface,
        private readonly scheduler: SchedulerService.Interface,
        private readonly files: ObjectStorage.Interface,
        private readonly buildParams: BuildParams.Interface
    ) {}

    async handle() {
        const schedule = { id: "1", tenant: "root", namespace: "cms" };
        const scheduleFor = new Date();
        return {
            statusCode: 200,
            body: {
                task: await messageOf(this.tasks.send({ id: "1", definitionId: "task" }, 0)),
                schedule: await messageOf(this.scheduler.create({ ...schedule, scheduleFor })),
                unschedule: await messageOf(this.scheduler.delete(schedule)),
                isScheduled: await this.scheduler.exists(schedule),
                upload: await messageOf(this.files.put("file", Buffer.from("x"))),
                deleteFile: await messageOf(this.files.delete("file")),
                maxModels: this.buildParams.get("CmsSchemaCacheMaxModels")
            }
        };
    }
}

class ServicesRouteDefinition implements HttpRouteDefinition.Interface {
    readonly name = "test:services";
    readonly method = "GET";
    readonly path = "/test/services";
    readonly handler = HttpRouteHandler.createImplementation({
        implementation: ServicesRoute,
        dependencies: [TaskService, SchedulerService, ObjectStorage, BuildParams]
    });
}

const servicesRoute = createRegisterExtensionPlugin(ctx => {
    ctx.container.register(
        HttpRouteDefinition.createImplementation({
            implementation: ServicesRouteDefinition,
            dependencies: []
        })
    );
});

describe("requests to the API on Cloudflare", () => {
    let workers: TestWorkers;
    const asRoot = { "x-tenant": "root" };

    beforeAll(async () => {
        workers = await createWorkers({
            extensions: [
                servicesRoute,
                createRouteExtension("POST", "/test/body", async (request, response) => {
                    const { body } = request;
                    const bytes = Buffer.isBuffer(body) ? body.toString("hex") : undefined;
                    return response.json({ bytes, body, query: request.query });
                }),
                createRouteExtension("GET", "/test/cookies", async (_, response) => {
                    return response.cookie("a", "1").cookie("b", "2").json({});
                }),
                createRouteExtension("GET", "/test/large", async (_, response) => {
                    return response.json({ text: "x".repeat(50_000) });
                }),
                createRouteExtension("GET", "/test/binary", async (_, response) => {
                    return response.type("bin").send(Buffer.from([0, 255, 128]));
                }),
                createRouteExtension("GET", "/test/stream", async (_, response) => {
                    const chunks = async function* () {
                        yield "data: one\n\n";
                        yield new TextEncoder().encode("data: two\n\n");
                    };
                    return response.end(new HttpStreamBody(chunks()));
                }),
                createRouteExtension("GET", "/test/hang", () => ROUTES_WITHOUT_ANSWER)
            ]
        });
        await workers.callSetup("/database");
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    afterAll(async () => {
        await workers.close();
    });

    const post = (contentType: string, body: BodyInit, path = "/test/body?a=1&b=2") => {
        const headers = { ...asRoot, "content-type": contentType, origin: "https://admin.test" };
        return workers.send(path, { method: "POST", headers, body });
    };

    it("reads JSON, text and binary bodies, and the query", async () => {
        const json = await post("application/json", JSON.stringify({ a: 1 }));
        expect(await json.json()).toEqual({ body: { a: 1 }, query: { a: "1", b: "2" } });

        const text = await post("text/plain", "hello");
        expect((await text.json()).body).toBe("hello");

        const binary = await post("application/octet-stream", new Uint8Array([0, 255, 128]));
        expect((await binary.json()).bytes).toBe("00ff80");
    });

    it("refuses a body over the limit, in a way a browser can read", async () => {
        vi.stubEnv("WEBINY_API_MAX_REQUEST_BODY_BYTES", "10");
        const response = await post("text/plain", "more than ten bytes");
        vi.stubEnv("WEBINY_API_MAX_REQUEST_BODY_BYTES", "");

        expect(response.status).toBe(413);
        expect(response.headers.get("access-control-allow-origin")).toBe("https://admin.test");
    });

    it("answers with several cookies, binary content and a stream", async () => {
        const cookies = await workers.send("/test/cookies", { headers: asRoot });
        expect(cookies.headers.getSetCookie()).toHaveLength(2);

        const binary = await workers.send("/test/binary", { headers: asRoot });
        expect([...new Uint8Array(await binary.arrayBuffer())]).toEqual([0, 255, 128]);

        const stream = await workers.send("/test/stream", { headers: asRoot });
        expect(await stream.text()).toBe("data: one\n\ndata: two\n\n");
    });

    it("compresses a large answer, and tells Cloudflare not to do it again", async () => {
        const inits: unknown[] = [];
        const OriginalResponse = globalThis.Response;
        vi.stubGlobal(
            "Response",
            class extends OriginalResponse {
                constructor(body?: BodyInit | null, init?: ResponseInit) {
                    super(body, init);
                    inits.push(init);
                }
            }
        );
        const headers = { ...asRoot, "accept-encoding": "gzip" };
        const compressed = await workers.send("/test/large", { headers });
        const small = await workers.send("/test/cookies", { headers });
        vi.unstubAllGlobals();

        expect(compressed.headers.get("content-encoding")).toBe("gzip");
        const bytes = Buffer.from(await compressed.arrayBuffer());
        expect(JSON.parse(gunzipSync(bytes).toString()).text).toHaveLength(50_000);
        expect(small.headers.has("content-encoding")).toBe(false);
        expect(inits).toEqual([
            expect.objectContaining({ encodeBody: "manual" }),
            expect.not.objectContaining({ encodeBody: "manual" })
        ]);
    });

    it("answers 504 when a request hangs, logs it, and goes on with the next one", async () => {
        await workers.send("/test/cookies", { headers: asRoot }, ["one"]);
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

        const headers = { ...asRoot, origin: "https://admin.test" };
        const hanging = workers.send("/test/hang", { headers }, ["one"]);
        await vi.advanceTimersByTimeAsync(30_000);
        const response = await hanging;
        vi.useRealTimers();

        expect(response.status).toBe(504);
        expect(response.headers.get("access-control-allow-origin")).toBe("https://admin.test");
        const line = JSON.parse(log.mock.calls.at(-1)?.[0]);
        expect(line).toMatchObject({
            method: "GET",
            path: "/test/hang",
            pools: [{ storage: "default", max: 5, waiting: 0 }]
        });

        const next = await workers.send("/test/cookies", { headers: asRoot }, ["one"]);
        expect(next.status).toBe(200);
    });

    it("fails clearly where a feature isn't there yet, and lets the rest work", async () => {
        const response = await workers.send("/test/services", { headers: asRoot });
        expect(await response.json()).toEqual({
            task: "Background tasks are not available on Cloudflare yet.",
            schedule: "Scheduled publishing is not available on Cloudflare yet.",
            unschedule: "worked",
            isScheduled: false,
            upload: "File uploads are not available on Cloudflare yet.",
            deleteFile: "worked",
            maxModels: 200
        });
    });

    it("answers 500 when the object's settings are incomplete", async () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        vi.stubEnv("WEBINY_UPLOAD_SECRET", "");
        const response = await workers.send("/graphql", { method: "OPTIONS" }, ["unconfigured"]);
        vi.stubEnv("WEBINY_UPLOAD_SECRET", "test-upload-secret");

        expect(response.status).toBe(500);
        expect(log.mock.calls.at(-1)?.[0]).toContain("WEBINY_UPLOAD_SECRET");
    });
});
