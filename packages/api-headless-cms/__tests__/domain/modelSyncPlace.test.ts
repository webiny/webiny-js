import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ModelSyncPlace } from "~/domain/modelStorageSync/ModelSyncPlace.js";

describe("ModelSyncPlace", () => {
    it("goes on where it stopped, but starts over on another storage", () => {
        const stored = ModelSyncPlace.at("pg-1", "cursor").toData();

        expect(ModelSyncPlace.resume(stored, "pg-1").cursor).toBe("cursor");
        expect(ModelSyncPlace.resume(stored, "pg-2").cursor).toBeNull();
        expect(ModelSyncPlace.resume(undefined, "pg-1").cursor).toBeNull();
        expect(ModelSyncPlace.at("pg-1", null).toData()).toBeNull();
    });
});
