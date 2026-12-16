import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { FolderDto } from "./FolderDto.js";
import { FolderPaths } from "./FolderPaths.js";

describe("FolderPaths.toOptions", () => {
    it("labels each folder with its path of titles, sorted by label", () => {
        const folders: FolderDto[] = [
            { id: "f3", title: "Controllers", parentId: "f1" },
            { id: "f1", title: "Products", parentId: null },
            { id: "f4", title: "Sensors", parentId: "f3" },
            { id: "f2", title: "Blog", parentId: null }
        ];

        expect(FolderPaths.toOptions(folders)).toEqual([
            { id: "f2", label: "Blog" },
            { id: "f1", label: "Products" },
            { id: "f3", label: "Products / Controllers" },
            { id: "f4", label: "Products / Controllers / Sensors" }
        ]);
    });

    it("ends the path at a parent that is not listed", () => {
        const folders: FolderDto[] = [{ id: "f2", title: "Controllers", parentId: "gone" }];

        expect(FolderPaths.toOptions(folders)).toEqual([{ id: "f2", label: "Controllers" }]);
    });

    it("stops at a parent cycle", () => {
        const folders: FolderDto[] = [
            { id: "a", title: "A", parentId: "b" },
            { id: "b", title: "B", parentId: "a" }
        ];

        expect(FolderPaths.toOptions(folders)).toEqual([
            { id: "b", label: "A / B" },
            { id: "a", label: "B / A" }
        ]);
    });

    it("returns no options for no folders", () => {
        expect(FolderPaths.toOptions([])).toEqual([]);
    });
});
