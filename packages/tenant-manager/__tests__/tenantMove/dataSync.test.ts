import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { TenantCopyTargetInUseError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { MovableStorages } from "~/api/domain/MovableStorages.js";
import { MoveHarness } from "./MoveHarness.js";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

describe("Tenant manager: what the people in a moved tenant see", () => {
    let harness: MoveHarness;

    const pass = (ms: number) => vi.setSystemTime(Date.now() + ms);
    const statusOf = async () => (await harness.getDataSync())?.status;
    /* Starts a move whose catch-up needs this many more rounds, and does the first one. */
    const switchTenant = async (rounds: number) => {
        harness.rounds = Array.from({ length: rounds }, () => "waiting" as const);
        const { id } = (await harness.start()).value;
        await harness.run();
        return id;
    };

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        harness = new MoveHarness();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("is nothing for a tenant that was never moved", async () => {
        expect(await harness.getDataSync()).toBeNull();
    });

    it("is nothing until the switch, then a sync, in whatever part of the move they ask", async () => {
        const seen: Record<string, string | undefined> = {};
        const parts = ["users 1", "copy 1", "verify", "access", "change record", "answer", "round"];
        for (const part of parts) {
            harness.before[part] = async () => {
                seen[part] = await statusOf();
            };
        }

        await harness.start();
        await harness.runToEnd();

        expect(seen).toEqual({
            "users 1": undefined,
            "copy 1": undefined,
            verify: undefined,
            access: undefined,
            "change record": undefined,
            // The tenant is on the new storage, and the move doesn't know it yet.
            answer: "running",
            round: "running"
        });
    });

    it("has finished after a round that started when no request could still be writing", async () => {
        const id = await switchTenant(3);
        expect(await harness.getDataSync()).toEqual({ id, status: "running" });

        pass(29 * SECOND);
        await harness.run();
        expect(await harness.getDataSync()).toEqual({ id, status: "running" });

        pass(1 * SECOND);
        await harness.run();
        expect(await harness.getDataSync()).toEqual({ id, status: "finished" });
        // For root the move goes on.
        expect((await harness.describe()).status).toBe("running");

        await harness.runToEnd();
        expect(await harness.getDataSync()).toEqual({ id, status: "finished" });
    });

    it("has failed when their changes can't arrive, until root tries again", async () => {
        harness.broken.add("round");
        const { id } = (await harness.start()).value;
        while ((await harness.run()).isOk()) {
            expect(await statusOf()).toBe("running");
        }
        expect(await harness.getDataSync()).toEqual({ id, status: "failed" });

        harness.broken.clear();
        harness.rounds = ["waiting"];
        pass(MINUTE);
        await harness.retry(id);
        expect(await harness.getDataSync()).toEqual({ id, status: "running" });

        await harness.runToEnd();
        expect(await harness.getDataSync()).toEqual({ id, status: "finished" });
    });

    it("has failed when the task is silent, and finished if it fails after their changes arrived", async () => {
        await switchTenant(2);
        pass(21 * MINUTE);
        expect(await statusOf()).toBe("failed");

        await harness.run();
        pass(21 * MINUTE);
        expect((await harness.describe()).status).toBe("failed");
        expect(await statusOf()).toBe("finished");
    });

    it("is nothing when a move fails or is canceled before the switch", async () => {
        harness.refusal = new TenantCopyTargetInUseError("pg", "acme");
        await harness.start();
        await harness.run();
        expect((await harness.describe()).status).toBe("failed");
        expect(await harness.getDataSync()).toBeNull();

        harness.refusal = null;
        const { id } = (await harness.start()).value;
        await harness.cancel(id);
        expect(await harness.getDataSync()).toBeNull();
    });

    it("is nothing again during the tenant's next move, until its switch", async () => {
        await switchTenant(0);
        await harness.runToEnd();
        expect(await statusOf()).toBe("finished");

        const { id } = (await harness.start("other-pg")).value;
        expect(await harness.getDataSync()).toBeNull();

        await harness.runToEnd();
        expect(await harness.getDataSync()).toMatchObject({ id });
    });
});

describe("MovableStorages", () => {
    const storage = (id: string, type = "postgres", retired = false) => ({ id, type, retired });
    const allowMoves = (...storages: ReturnType<typeof storage>[]) => {
        return MovableStorages.from(storages).allowMoves();
    };

    it("allow moves when one of them can take a tenant of another one", () => {
        expect(allowMoves(storage("default", "dynamodb"), storage("eu"))).toBe(true);
        expect(allowMoves(storage("default"), storage("eu"))).toBe(true);
        expect(allowMoves(storage("eu"), storage("old", "postgres", true))).toBe(true);
    });

    it("don't with one storage, or without another one that takes tenants", () => {
        expect(allowMoves(storage("default"))).toBe(false);
        expect(allowMoves(storage("default", "dynamodb"))).toBe(false);
        expect(allowMoves(storage("default", "sqlite"), storage("eu"))).toBe(false);
        expect(allowMoves(storage("default", "dynamodb"), storage("old", "postgres", true))).toBe(
            false
        );
    });
});
