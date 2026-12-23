import { beforeEach, describe, expect, it, vi } from "vitest";
import { compress, decompress } from "@webiny/utils/features/compression/legacy/gzip.js";
import type { ListAppLambdaFunctionsService } from "~/abstractions/services/ListAppLambdaFunctionsService.js";

type Env = Record<string, string>;
type Listener = (topic: string, message: Buffer) => Promise<void>;

const session = vi.hoisted(() => ({
    listener: undefined as unknown,
    published: [] as string[],
    workerEnvs: [] as unknown[]
}));

vi.mock("mqtt", () => {
    const client = {
        subscribeAsync: async () => undefined,
        on: (_: string, listener: unknown) => {
            session.listener = listener;
        },
        publish: async (_: string, message: string) => {
            session.published.push(message);
        }
    };
    return { default: { connectAsync: async () => client } };
});

vi.mock("worker_threads", async () => {
    const { EventEmitter } = await import("node:events");
    class Worker extends EventEmitter {
        constructor(_: string, options: { env: unknown }) {
            super();
            session.workerEnvs.push(options.env);
            this.on("newListener", event => {
                if (event === "message") {
                    const answer = JSON.stringify({ success: true, result: { ok: true } });
                    setImmediate(() => this.emit("message", answer));
                }
            });
        }
        async terminate() {}
    }
    return { Worker, default: { Worker } };
});

const { initInvocationForwarding } = await import("~/features/Watch/initInvocationForwarding.js");

const SESSION_ID = 1;

const functionsList = {
    list: [{ name: "wby-graphql", path: "/build/handler.js" }],
    meta: { count: 1, totalCount: 1 }
} as unknown as ListAppLambdaFunctionsService.Result;

const invoke = async (toLocalEnv: (env: Env) => Promise<Env>) => {
    await initInvocationForwarding({
        iotEndpoint: "wss://iot",
        iotEndpointTopic: "watch",
        sessionId: SESSION_ID,
        functionsList,
        toLocalEnv
    });

    const compressedArgs = await compress(JSON.stringify([{}, {}]));
    const event = {
        eventType: "webiny.watch.functionInvocation",
        eventId: 10,
        data: {
            sessionId: SESSION_ID,
            functionName: "wby-graphql",
            env: { FROM: "lambda" },
            compressedArgs
        }
    };
    const listener = session.listener as Listener;
    await listener("watch", Buffer.from(JSON.stringify(event)));

    const answer = JSON.parse(session.published.at(-1)!);
    return answer.data;
};

const unzip = async (value: { data: number[] }) => {
    const json = await decompress(Buffer.from(value.data));
    return JSON.parse(json.toString());
};

describe("a forwarded invocation of a watched function", () => {
    beforeEach(() => {
        session.published = [];
        session.workerEnvs = [];
    });

    it("runs locally with the local env", async () => {
        const answer = await invoke(async env => ({ ...env, WEBINY_TENANT_STORAGES: "[]" }));

        expect(session.workerEnvs).toEqual([
            { FROM: "lambda", WEBINY_TENANT_STORAGES: "[]", WEBINY_WATCH_LOCAL_INVOCATION: "1" }
        ]);
        expect(answer.originalEventId).toBe(10);
        await expect(unzip(answer.compressedResult)).resolves.toEqual({ ok: true });
    });

    it("answers with the error when the local env can't be built, and runs nothing", async () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

        const answer = await invoke(async () => {
            throw new Error("Could not read the tenant storages' secret");
        });

        expect(session.workerEnvs).toEqual([]);
        expect(answer.compressedResult).toBeNull();
        await expect(unzip(answer.compressedError)).resolves.toMatchObject({
            message: "Could not read the tenant storages' secret"
        });
        log.mockRestore();
    });
});
