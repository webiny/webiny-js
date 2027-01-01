import type { KeepLoadedStorage } from "~/object/KeepLoaded.js";

export class FakeObjectStorage {
    readonly values = new Map<string, unknown>();
    alarmAt: number | null = null;
    writes = 0;

    async get(key: string) {
        return this.values.get(key);
    }

    async put(key: string, value: unknown) {
        this.writes++;
        this.values.set(key, value);
    }

    async getAlarm() {
        return this.alarmAt;
    }

    async setAlarm(time: number) {
        this.alarmAt = time;
    }

    asStorage(): KeepLoadedStorage {
        return this as unknown as KeepLoadedStorage;
    }
}
