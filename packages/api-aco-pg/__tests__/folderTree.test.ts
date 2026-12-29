import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CatalogFolder } from "~/domain/CatalogFolder.js";
import { FolderTree } from "~/domain/FolderTree.js";

const folder = (id: string, parentId: string | null = null, slug = id) => {
    return { id, type: "page", slug, parentId };
};
const describePlaces = (folders: CatalogFolder[]) => {
    return Object.fromEntries(
        folders.map(({ row }) => [row.id, `${row.slug_path} in ${row.parent_id}`])
    );
};

describe("FolderTree", () => {
    it("finds the place of folders that come in any order", () => {
        const folders = [folder("c", "b"), folder("b", "a", "bee"), folder("d"), folder("a")];
        const catalog = FolderTree.from(folders).toCatalog();
        expect(describePlaces(catalog)).toEqual({
            a: "root/a in root",
            b: "root/a/bee in a",
            c: "root/a/bee/c in b",
            d: "root/d in root"
        });
        expect(catalog.find(({ id }) => id === "c")!.row.id_path).toEqual(["a", "b", "c"]);
    });

    it("puts folders into others that stay where they are", () => {
        const top = CatalogFolder.place(folder("top"), null);
        const above = [top, CatalogFolder.place(folder("in-top", "top"), top)];
        const folders = [folder("b", "a"), folder("a", "in-top"), folder("c", "nowhere")];
        expect(describePlaces(FolderTree.from(folders, above).toCatalog())).toEqual({
            a: "root/top/in-top/a in in-top",
            b: "root/top/in-top/a/b in a",
            c: "root/c in root"
        });
    });

    it("leaves out folders that are inside each other, and what is in them", () => {
        const folders = [folder("a", "b"), folder("b", "a"), folder("in-a", "a"), folder("c")];
        expect(describePlaces(FolderTree.from(folders).toCatalog())).toEqual({
            c: "root/c in root"
        });
    });
});

describe("CatalogFolder", () => {
    it("knows when what is in it has to move with it", () => {
        const parent = CatalogFolder.place(folder("a"), null);
        const child = CatalogFolder.place(folder("b", "a"), parent);
        expect(parent.hasSamePlace(folder("a"))).toBe(true);
        expect(child.hasSamePlace({ ...folder("b", "a"), type: "file" })).toBe(true);
        expect(child.hasSamePlace(folder("b", "a", "renamed"))).toBe(false);
        expect(child.hasSamePlace(folder("b"))).toBe(false);
    });
});
