import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ApiRouter } from "~/router/ApiRouter.js";

describe("ApiRouter", () => {
    let router: ApiRouter;
    let calls: string[];
    let unreachable: string[];
    let held: Map<string, () => void>;

    beforeEach(() => {
        router = new ApiRouter();
        calls = [];
        unreachable = [];
        held = new Map();
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    const send = (method = "GET", names = "a,b,c", hold = false) => {
        const request = new Request("https://api.example.com/graphql", {
            method,
            headers: { origin: "https://admin.test" }
        });
        return router.route(request, {
            WEBINY_API_OBJECTS: names,
            API_OBJECTS: {
                getByName: name => ({
                    fetch: async () => {
                        calls.push(name);
                        if (unreachable.includes(name)) {
                            throw new Error("Network connection lost.");
                        }
                        if (hold) {
                            await new Promise<void>(resolve => held.set(name, resolve));
                        }
                        return new Response(name);
                    }
                })
            }
        });
    };

    it("gives a request to the object with the fewest in progress", async () => {
        const first = send("GET", "a,b,c", true);
        const second = send("GET", "a,b,c", true);
        const third = send("GET", "a,b,c", true);
        expect([...calls].sort()).toEqual(["a", "b", "c"]);

        held.get("b")?.();
        await Promise.race([first, second, third]);
        await send();
        expect(calls.at(-1)).toBe("b");
    });

    it("spreads requests over objects that are equally busy", async () => {
        for (let i = 0; i < 60; i++) {
            await send();
        }
        expect(new Set(calls)).toEqual(new Set(["a", "b", "c"]));
    });

    it("sends a read to another object when the first can't be reached", async () => {
        unreachable = ["a", "b"];
        vi.spyOn(Math, "random").mockReturnValue(0);
        const response = await send("GET", "a,c");
        expect(await response.text()).toBe("c");
        expect(calls).toEqual(["a", "c"]);
    });

    it("never repeats a write", async () => {
        unreachable = ["a", "b", "c"];
        const response = await send("POST");
        expect(response.status).toBe(503);
        expect(calls).toHaveLength(1);
        expect(response.headers.get("access-control-allow-origin")).toBe("https://admin.test");
    });

    it("answers 503 when no object can be reached, and counts none of it as in progress", async () => {
        unreachable = ["a", "b", "c"];
        expect((await send()).status).toBe(503);
        expect(calls).toHaveLength(2);

        unreachable = [];
        calls = [];
        for (let i = 0; i < 60; i++) {
            await send();
        }
        expect(new Set(calls)).toEqual(new Set(["a", "b", "c"]));
    });

    it("answers 503 when it has no objects to send to", async () => {
        expect((await send("GET", "")).status).toBe(503);
    });
});
