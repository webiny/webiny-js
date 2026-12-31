import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ProcessCache } from "~/features/processCache/index.js";
import type { LoadedValue } from "~/features/processCache/index.js";

const NOW = 1_000_000;
const TTL = 1_000;

const abandoned = () => {
    return vi.fn(() => new Promise<LoadedValue<string>>(() => {}));
};

const loading = (value: string, expiresAt = NOW + TTL) => {
    return vi.fn(async () => ({ value, expiresAt }));
};

// A load that ends when the test says so, with what it says.
const pausedLoad = () => {
    let finish: (loaded: LoadedValue<string>) => void = () => undefined;
    const load = () => {
        return new Promise<LoadedValue<string>>(resolve => {
            finish = resolve;
        });
    };
    return { load, finish: (loaded: LoadedValue<string>) => finish(loaded) };
};

describe("ProcessCache", () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("shares a finished value with every owner until it expires", async () => {
        const cache = new ProcessCache<string>(10);
        const first = loading("first");
        const second = loading("second", NOW + 10 * TTL);

        expect(await cache.load({ key: "k", owner: {}, load: first })).toBe("first");
        expect(await cache.load({ key: "k", owner: {}, load: second })).toBe("first");
        expect(second).not.toHaveBeenCalled();

        vi.setSystemTime(NOW + TTL);
        expect(await cache.load({ key: "k", owner: {}, load: second })).toBe("second");
    });

    it("runs one load for the callers of one owner that arrive together", async () => {
        const cache = new ProcessCache<string>(10);
        const owner = {};
        const load = loading("value");

        const values = await Promise.all([
            cache.load({ key: "k", owner, load }),
            cache.load({ key: "k", owner, load }),
            cache.load({ key: "k", owner, load })
        ]);

        expect(values).toEqual(["value", "value", "value"]);
        expect(load).toHaveBeenCalledTimes(1);
    });

    it("treats callers that name no owner as one", async () => {
        const cache = new ProcessCache<string>(10);
        const load = loading("value");

        await Promise.all([
            cache.load({ key: "k", owner: undefined, load }),
            cache.load({ key: "k", owner: undefined, load })
        ]);

        expect(load).toHaveBeenCalledTimes(1);
    });

    it("never makes an owner wait on work another one abandoned", async () => {
        const cache = new ProcessCache<string>(10);
        void cache.load({ key: "k", owner: {}, load: abandoned() });

        const load = loading("value");
        expect(await cache.load({ key: "k", owner: {}, load })).toBe("value");
        expect(load).toHaveBeenCalledTimes(1);
    });

    it("forgets a failed load", async () => {
        const cache = new ProcessCache<string>(10);
        const owner = {};
        const failing = async () => {
            throw new Error("Down.");
        };

        await expect(cache.load({ key: "k", owner, load: failing })).rejects.toThrow("Down.");
        expect(await cache.load({ key: "k", owner, load: loading("value") })).toBe("value");
    });

    it("doesn't keep a value that has already expired", async () => {
        const cache = new ProcessCache<string>(10);
        const load = loading("value", 0);

        await cache.load({ key: "k", owner: undefined, load });
        await cache.load({ key: "k", owner: undefined, load });

        expect(load).toHaveBeenCalledTimes(2);
    });

    it("keeps an undefined value", async () => {
        const cache = new ProcessCache<string | undefined>(10);
        const load = vi.fn(async () => ({ value: undefined, expiresAt: NOW + TTL }));

        await cache.load({ key: "k", owner: undefined, load });
        await cache.load({ key: "k", owner: undefined, load });

        expect(load).toHaveBeenCalledTimes(1);
    });

    it("drops the oldest value when it is full", async () => {
        const cache = new ProcessCache<string>(2);
        for (const key of ["a", "b", "c"]) {
            await cache.load({ key, owner: undefined, load: loading(key) });
        }

        const again = loading("again");
        expect(await cache.load({ key: "b", owner: undefined, load: again })).toBe("b");
        expect(await cache.load({ key: "c", owner: undefined, load: again })).toBe("c");
        expect(await cache.load({ key: "a", owner: undefined, load: again })).toBe("again");
    });

    it("doesn't keep what was loading when it was cleared", async () => {
        const cache = new ProcessCache<string>(10);
        const before = cache.load({ key: "k", owner: undefined, load: loading("before") });
        cache.clear();

        expect(await before).toBe("before");
        expect(await cache.load({ key: "k", owner: undefined, load: loading("after") })).toBe(
            "after"
        );
    });

    describe("when two owners load one key at the same time", () => {
        const good = (value: string) => ({ value, expiresAt: NOW + TTL });
        const failed = (value: string, expiresAt = NOW + TTL) => {
            return { value, expiresAt, failed: true };
        };

        const startTwo = () => {
            const cache = new ProcessCache<string>(10);
            const [older, newer] = [pausedLoad(), pausedLoad()];
            const olderValue = cache.load({ key: "k", owner: {}, load: older.load });
            const newerValue = cache.load({ key: "k", owner: {}, load: newer.load });
            const read = () => cache.load({ key: "k", owner: {}, load: loading("read again") });
            return { cache, older, newer, olderValue, newerValue, read };
        };

        it("keeps the one that started later, whichever ends last", async () => {
            const first = startTwo();
            first.newer.finish(good("newer"));
            await first.newerValue;
            first.older.finish(good("older"));
            expect(await first.olderValue).toBe("newer");
            expect(await first.read()).toBe("newer");

            const second = startTwo();
            second.older.finish(good("older"));
            await second.olderValue;
            second.newer.finish(good("newer"));
            expect(await second.newerValue).toBe("newer");
            expect(await second.read()).toBe("newer");
        });

        it("never replaces a good value with a failure", async () => {
            const first = startTwo();
            first.newer.finish(good("good"));
            await first.newerValue;
            first.older.finish(failed("failed"));
            expect(await first.olderValue).toBe("good");
            expect(await first.read()).toBe("good");

            const second = startTwo();
            second.older.finish(good("good"));
            await second.olderValue;
            // A failure that isn't to be kept doesn't drop the good value either.
            second.newer.finish(failed("failed", 0));
            expect(await second.newerValue).toBe("good");
            expect(await second.read()).toBe("good");
        });

        it("replaces a failure with a good value, even one that started earlier", async () => {
            const { older, newer, olderValue, newerValue, read } = startTwo();
            newer.finish(failed("failed"));
            expect(await newerValue).toBe("failed");
            older.finish(good("good"));
            expect(await olderValue).toBe("good");
            expect(await read()).toBe("good");
        });

        it("keeps a value that was set over a load that started before it", async () => {
            const { cache, older, olderValue, read } = startTwo();
            cache.set("k", good("set"));
            older.finish(good("older"));
            expect(await olderValue).toBe("set");
            expect(await read()).toBe("set");
        });
    });
});
