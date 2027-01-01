import type { DurableObjectStorage } from "@cloudflare/workers-types";

const LAST_REQUEST_KEY = "lastRequestAt";
const ALARM_INTERVAL_MS = 30_000;
const RECORD_INTERVAL_MS = 60_000;
const IDLE_LIMIT_MS = 7 * 24 * 60 * 60 * 1000;

export type KeepLoadedStorage = Pick<DurableObjectStorage, "get" | "put" | "getAlarm" | "setAlarm">;

/*
 * Cloudflare unloads an object after a quiet minute or two, and its next request is slow. An alarm
 * every 30 seconds prevents that, which Cloudflare doesn't document. An object nobody uses any more
 * stops its alarm after 7 days, and the next request starts it again.
 */
export class KeepLoaded {
    private recordedAt = 0;

    constructor(private readonly storage: KeepLoadedStorage) {}

    async onRequest(): Promise<void> {
        const now = Date.now();
        if (now - this.recordedAt < RECORD_INTERVAL_MS) {
            return;
        }
        this.recordedAt = now;

        // Otherwise Cloudflare holds back answers until the write is confirmed.
        const options = { allowUnconfirmed: true };
        await this.storage.put(LAST_REQUEST_KEY, now, options);
        const alarmAt = await this.storage.getAlarm();
        if (alarmAt === null) {
            await this.storage.setAlarm(now + ALARM_INTERVAL_MS, options);
        }
    }

    async onAlarm(): Promise<void> {
        const now = Date.now();
        const lastRequestAt = await this.storage.get<number>(LAST_REQUEST_KEY);
        if (!lastRequestAt || now - lastRequestAt > IDLE_LIMIT_MS) {
            return;
        }
        await this.storage.setAlarm(now + ALARM_INTERVAL_MS);
    }
}
