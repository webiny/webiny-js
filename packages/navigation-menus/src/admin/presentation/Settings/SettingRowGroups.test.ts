import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { SettingRowVm } from "./SettingRowVm.js";
import { SettingRowGroups } from "./SettingRowGroups.js";

const rows = (...keys: string[]) => keys.map(key => ({ key }) as unknown as SettingRowVm);
const keysOf = (groups: ReturnType<SettingRowGroups["toList"]>) =>
    groups.map(group => ({ half: group.half, keys: group.rows.map(row => row.key) }));

describe("SettingRowGroups", () => {
    it("pairs consecutive half rows and keeps the order", () => {
        const groups = SettingRowGroups.from(rows("a", "b", "c", "d"), key => "bc".includes(key));
        expect(keysOf(groups.toList())).toEqual([
            { half: false, keys: ["a"] },
            { half: true, keys: ["b", "c"] },
            { half: false, keys: ["d"] }
        ]);
    });

    it("keeps a lone half row at full width", () => {
        const groups = SettingRowGroups.from(
            rows("a", "b", "c"),
            key => key === "a" || key === "c"
        );
        expect(keysOf(groups.toList())).toEqual([
            { half: false, keys: ["a"] },
            { half: false, keys: ["b"] },
            { half: false, keys: ["c"] }
        ]);
    });
});
