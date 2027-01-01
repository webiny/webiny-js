import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { KeepLoaded } from "~/object/KeepLoaded.js";
import { FakeObjectStorage } from "~tests/support/FakeObjectStorage.js";

const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;

describe("KeepLoaded", () => {
    let storage: FakeObjectStorage;
    let loaded: KeepLoaded;

    beforeEach(() => {
        vi.useFakeTimers({ now: new Date("2027-01-01T00:00:00Z") });
        storage = new FakeObjectStorage();
        loaded = new KeepLoaded(storage.asStorage());
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("sets an alarm 30 seconds after the first request, and again after each alarm", async () => {
        await loaded.onRequest();
        expect(storage.alarmAt).toBe(Date.now() + 30 * SECOND);

        vi.advanceTimersByTime(30 * SECOND);
        storage.alarmAt = null;
        await loaded.onAlarm();
        expect(storage.alarmAt).toBe(Date.now() + 30 * SECOND);
    });

    it("records requests at most once a minute, and never moves an alarm that is set", async () => {
        await loaded.onRequest();
        const { alarmAt } = storage;
        vi.advanceTimersByTime(10 * SECOND);
        await loaded.onRequest();
        expect(storage.writes).toBe(1);

        vi.advanceTimersByTime(50 * SECOND);
        await loaded.onRequest();
        expect(storage.writes).toBe(2);
        expect(storage.alarmAt).toBe(alarmAt);
    });

    it("stops after 7 days without a request, and the next request starts it again", async () => {
        await loaded.onRequest();

        vi.advanceTimersByTime(7 * DAY);
        storage.alarmAt = null;
        await loaded.onAlarm();
        expect(storage.alarmAt).not.toBeNull();

        vi.advanceTimersByTime(30 * SECOND);
        storage.alarmAt = null;
        await loaded.onAlarm();
        expect(storage.alarmAt).toBeNull();

        await loaded.onRequest();
        expect(storage.alarmAt).not.toBeNull();
    });

    it("goes on after Cloudflare replaced the object in memory", async () => {
        await loaded.onRequest();
        storage.alarmAt = null;

        const replacement = new KeepLoaded(storage.asStorage());
        await replacement.onAlarm();
        expect(storage.alarmAt).not.toBeNull();
    });
});
