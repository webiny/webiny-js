import type { ApiObject } from "~/index.js";
import type { ApiObjectClass } from "~/index.js";
import { FakeObjectStorage } from "./FakeObjectStorage.js";

// A namespace binding: one object per name, built when it's first used.
export class FakeApiObjects {
    readonly storages = new Map<string, FakeObjectStorage>();
    private readonly objects = new Map<string, ApiObject>();

    constructor(private readonly ApiObject: ApiObjectClass) {}

    getByName(name: string): ApiObject {
        const existing = this.objects.get(name);
        if (existing) {
            return existing;
        }
        const storage = new FakeObjectStorage();
        const state = { storage, waitUntil: () => {} };
        const object = new this.ApiObject(state as never, {});
        this.storages.set(name, storage);
        this.objects.set(name, object);
        return object;
    }
}
