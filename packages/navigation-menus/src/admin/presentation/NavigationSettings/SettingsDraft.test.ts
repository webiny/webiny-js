import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SettingsScopeId } from "~/admin/domain/settings/SettingsScopeId.js";
import { SettingsDraft } from "./SettingsDraft.js";

const KEY = "baseUrl";

describe("SettingsDraft.globalLevel", () => {
    it("is the global level with the working global map", () => {
        const draft = SettingsDraft.from({ global: { [KEY]: "/a" }, languages: { en: {} } });
        draft.set(SettingsScopeId.GLOBAL, KEY, "/b");

        expect(draft.globalLevel()).toEqual({
            level: "global",
            language: null,
            values: { [KEY]: "/b" }
        });
    });
});
