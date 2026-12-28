import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PackageScheduler } from "../src/PackageScheduler";

const tick = () => new Promise(resolve => setTimeout(resolve, 5));

describe("PackageScheduler", () => {
    it("starts a package when its own dependencies are built, not when a whole batch is", async () => {
        const events: string[] = [];
        const slow = Promise.withResolvers<void>();

        const scheduler = new PackageScheduler({
            buildOrder: ["fast", "slow", "app"],
            dependencies: { fast: [], slow: [], app: ["fast"] },
            concurrency: 4,
            build: async name => {
                events.push(`start ${name}`);
                if (name === "slow") {
                    await slow.promise;
                }
                if (name === "app") {
                    slow.resolve();
                }
                events.push(`end ${name}`);
            }
        });

        const { skipped, failures } = await scheduler.run();

        expect(skipped).toEqual([]);
        expect(failures).toEqual([]);
        const appStart = events.indexOf("start app");
        const fastEnd = events.indexOf("end fast");
        const slowEnd = events.indexOf("end slow");

        expect(appStart).toBeGreaterThan(fastEnd);
        expect(appStart).toBeLessThan(slowEnd);
    });

    it("starts dependents on `onBuilt`, before the build resolves", async () => {
        const app = Promise.withResolvers<void>();

        const scheduler = new PackageScheduler({
            buildOrder: ["lib", "app"],
            dependencies: { lib: [], app: ["lib"] },
            concurrency: 2,
            build: async (name, onBuilt) => {
                if (name === "app") {
                    app.resolve();
                    return;
                }
                onBuilt();
                await app.promise;
            }
        });

        const { skipped, failures } = await scheduler.run();

        expect(skipped).toEqual([]);
        expect(failures).toEqual([]);
    });

    it("waits for a dependency behind a package that is not built", async () => {
        const events: string[] = [];

        const scheduler = new PackageScheduler({
            buildOrder: ["lib", "app"],
            dependencies: { lib: [], notBuilt: ["lib"], app: ["notBuilt"] },
            concurrency: 2,
            build: async name => {
                events.push(`start ${name}`);
                await tick();
                events.push(`end ${name}`);
            }
        });

        await scheduler.run();

        expect(events).toEqual(["start lib", "end lib", "start app", "end app"]);
    });

    it("keeps to the limit and prefers the longest chain of dependents", async () => {
        const started: string[] = [];
        let running = 0;
        let mostRunning = 0;

        const scheduler = new PackageScheduler({
            buildOrder: ["leaf1", "leaf2", "base", "middle", "top"],
            dependencies: { leaf1: [], leaf2: [], base: [], middle: ["base"], top: ["middle"] },
            concurrency: 1,
            build: async name => {
                started.push(name);
                running++;
                mostRunning = Math.max(mostRunning, running);
                await tick();
                running--;
            }
        });

        await scheduler.run();

        expect(mostRunning).toBe(1);
        expect(started).toEqual(["base", "middle", "leaf1", "leaf2", "top"]);
    });

    it("finishes when packages depend on each other", async () => {
        const started: string[] = [];

        const scheduler = new PackageScheduler({
            buildOrder: ["a", "b"],
            dependencies: { a: ["b"], b: ["a"] },
            concurrency: 2,
            build: async name => {
                started.push(name);
            }
        });

        const { skipped, failures } = await scheduler.run();

        expect(skipped).toEqual([]);
        expect(failures).toEqual([]);
        expect(started).toEqual(["a", "b"]);
    });

    it("starts nothing new after a failure and returns what never started", async () => {
        const started: string[] = [];
        const error = new Error("failed");

        const scheduler = new PackageScheduler({
            buildOrder: ["broken", "app", "other"],
            dependencies: { broken: [], app: ["broken"], other: [] },
            concurrency: 1,
            build: async name => {
                started.push(name);
                throw error;
            }
        });

        const { skipped, failures } = await scheduler.run();

        expect(started).toEqual(["broken"]);
        expect(skipped).toEqual(["app", "other"]);
        expect(failures).toEqual([{ name: "broken", error }]);
    });
});
