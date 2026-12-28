import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { validateEsmImports } from "../packages/buildPackage/validateEsmImports.js";

describe("validateEsmImports", () => {
    let cwd: string;

    beforeEach(() => {
        const tmpDir = os.tmpdir();
        const prefix = path.join(tmpDir, "validate-esm-imports-");
        cwd = fs.mkdtempSync(prefix);

        const srcDir = path.join(cwd, "src");
        fs.mkdirSync(srcDir);

        vi.spyOn(console, "log").mockImplementation(() => {});
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
        fs.rmSync(cwd, { recursive: true, force: true });
    });

    const validate = (fileName: string, content: string) => {
        const filePath = path.join(cwd, "src", fileName);
        fs.writeFileSync(filePath, content);

        return validateEsmImports({ cwd });
    };

    it.each([
        ["import", `import { a } from "./a";`],
        ["type import", `import type { A } from "./a";`],
        ["side effect import", `import "./a";`],
        ["alias import", `import { a } from "~/a";`],
        ["parent import", `import { a } from "../a";`],
        ["named export", `export { a } from "./a";`],
        ["type export", `export type { A } from "./a";`],
        ["star export", `export * from "./a";`],
        ["namespace export", `export * as a from "./a";`],
        ["dynamic import", `const a = () => import("./a");`],
        ["dynamic import with a comment", `const a = import(/* webpackChunkName: "a" */ "./a");`]
    ])("should reject a relative %s without an extension", async (_, content) => {
        await expect(validate("index.ts", content)).rejects.toThrow("Found 1 invalid import(s)");
    });

    it("should check imports in files with JSX", async () => {
        const content = `import { A } from "./A";\nexport const B = () => <A title={"x"} />;`;

        await expect(validate("index.tsx", content)).rejects.toThrow("Found 1 invalid import(s)");
    });

    it("should accept packages, imports with an extension and computed dynamic imports", async () => {
        const content = [
            `import react from "react";`,
            `import { a } from "./a.js";`,
            `export * from "~/b.js";`,
            `const c = (name: string) => import(name);`,
            "const d = (name: string) => import(`./${name}`);",
            `const e = (name: string) => import("./" + name + "/x");`,
            `const text = 'import { x } from "./x"';`
        ].join("\n");

        await expect(validate("index.ts", content)).resolves.toBeUndefined();
    });

    it("should reject a file that cannot be parsed", async () => {
        const content = `import type { A } from "./a";`;

        await expect(validate("index.js", content)).rejects.toThrow(/Could not parse .*index\.js/);
    });
});
