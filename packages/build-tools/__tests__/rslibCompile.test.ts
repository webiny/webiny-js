import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { rslibCompile } from "../packages/buildPackage/rslibCompile.js";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>`;

describe("rslibCompile", () => {
    let cwd: string;

    beforeEach(() => {
        const tmpDir = os.tmpdir();
        const prefix = path.join(tmpDir, "rslib-compile-");
        cwd = fs.mkdtempSync(prefix);

        // The compiled SVG module imports `react`, and rslib has to find it.
        const nodeModulesPath = path.resolve(import.meta.dirname, "../../../node_modules");
        const linkPath = path.join(cwd, "node_modules");
        fs.symlinkSync(nodeModulesPath, linkPath, "junction");

        const srcDir = path.join(cwd, "src");
        fs.mkdirSync(srcDir);

        const scriptPath = path.join(srcDir, "index.ts");
        fs.writeFileSync(scriptPath, "export const a: number = 1;");

        const iconPath = path.join(srcDir, "icon.svg");
        fs.writeFileSync(iconPath, SVG);
    });

    afterEach(() => {
        fs.rmSync(cwd, { recursive: true, force: true });
    });

    const listOutput = () => {
        const distDir = path.join(cwd, "dist");
        return fs.readdirSync(distDir).sort();
    };

    it("should compile SVG files by default", async () => {
        await rslibCompile({ cwd });

        const output = listOutput();
        expect(output).toEqual([
            "icon.js",
            "icon.js.map",
            "icon.svg",
            "index.js",
            "index.js.map",
            "static"
        ]);
    });

    it("should only copy SVG files when `compileSvg` is `false`", async () => {
        await rslibCompile({ cwd, compileSvg: false });

        const output = listOutput();
        expect(output).toEqual(["icon.svg", "index.js", "index.js.map"]);
    });
});
