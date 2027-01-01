import fs from "node:fs";
import path from "node:path";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";

const src = path.join(import.meta.dirname, "../../src");

const collectImports = (file: string, seen = new Map<string, string[]>()) => {
    if (seen.has(file)) {
        return seen;
    }
    const code = fs.readFileSync(file, "utf8");
    const imports = [...code.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)].map(match => match[1]);
    seen.set(file, imports);
    for (const specifier of imports.filter(name => name.startsWith("."))) {
        const target = path.resolve(path.dirname(file), specifier.replace(/\.js$/, ".ts"));
        collectImports(target, seen);
    }
    return seen;
};

describe("the router Worker", () => {
    it("loads only its own files", () => {
        const files = collectImports(path.join(src, "router.ts"));
        const names = [...files.keys()].map(file => path.relative(src, file)).sort();
        expect(names).toEqual([
            "router.ts",
            "router/ApiRouter.ts",
            "router/ObjectLoad.ts",
            "router/types.ts"
        ]);

        const external = [...files.values()].flat().filter(name => !name.startsWith("."));
        expect(external).toEqual([]);
    });
});
