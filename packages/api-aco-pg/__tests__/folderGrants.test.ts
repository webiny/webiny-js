import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { FolderPermission } from "@webiny/api-aco/flp/flp.types.js";
import { FolderGrants } from "~/domain/FolderGrants.js";

describe("FolderGrants", () => {
    const owner: FolderPermission = { target: "admin:ann", level: "owner" };
    const viewer: FolderPermission = { target: "team:editors", level: "viewer" };
    const inherited: FolderPermission = { ...viewer, inheritedFrom: "parent:above" };
    const fromCode: FolderPermission = { ...viewer, plugin: true };

    it("has only a folder's own permissions, in their order", () => {
        const grants = FolderGrants.ofFolders([
            { id: "a", permissions: [inherited, owner, fromCode, viewer] },
            { id: "b", permissions: [inherited] },
            { id: "c", permissions: [viewer] }
        ]);
        expect(grants.listRowsOf(["a", "b"])).toEqual([
            { folder_id: "a", position: 0, target: "admin:ann", level: "owner" },
            { folder_id: "a", position: 1, target: "team:editors", level: "viewer" }
        ]);
    });

    it("lists the folders whose grants differ", () => {
        const before = FolderGrants.ofFolders([
            { id: "same", permissions: [owner, viewer] },
            { id: "swapped", permissions: [owner, viewer] },
            { id: "gone", permissions: [owner] }
        ]);
        const after = FolderGrants.ofFolders([
            { id: "same", permissions: [owner, inherited, viewer] },
            { id: "swapped", permissions: [viewer, owner] },
            { id: "new", permissions: [owner] }
        ]);
        expect(after.listChangedFolderIds(before).sort()).toEqual(["gone", "new", "swapped"]);
    });
});
