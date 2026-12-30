import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { tsCompile } from "../packages/buildPackage/tsCompile.js";
import { getCompilerPath } from "../packages/buildPackage/typescript/getCompilerPath.js";

const TS_CONFIG = {
    include: ["src"],
    compilerOptions: {
        target: "esnext",
        module: "esnext",
        moduleResolution: "bundler",
        strict: true,
        composite: true,
        emitDeclarationOnly: true,
        types: [],
        rootDir: "./src",
        outDir: "./dist",
        declarationDir: "./dist",
        paths: { "~/*": ["./src/*"] }
    }
};

describe.each([
    { compiler: "tsc", flag: undefined },
    { compiler: "tsc", flag: "false" },
    { compiler: "tsrs", flag: "true" }
])("tsCompile with WEBINY_BUILD_TSRS=$flag", ({ compiler, flag }) => {
    let cwd: string;

    const write = (fileName: string, content: string) => {
        const filePath = path.join(cwd, fileName);
        fs.writeFileSync(filePath, content);
    };

    const listBuildInfoFiles = () => {
        const fileNames = fs.readdirSync(cwd);
        return fileNames.filter(fileName => fileName.endsWith(".tsbuildinfo"));
    };

    beforeEach(() => {
        vi.stubEnv("WEBINY_BUILD_TSRS", flag);

        const tmpDir = os.tmpdir();
        const prefix = path.join(tmpDir, "ts-compile-");
        cwd = fs.mkdtempSync(prefix);

        const srcDir = path.join(cwd, "src");
        fs.mkdirSync(srcDir);

        const tsConfig = JSON.stringify(TS_CONFIG);
        write("tsconfig.build.json", tsConfig);
        write("package.json", `{ "name": "test" }`);
        write("src/user.ts", `export interface User { name: string }`);
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        fs.rmSync(cwd, { recursive: true, force: true });
    });

    it(`runs ${compiler}`, async () => {
        const compilerPath = await getCompilerPath();
        const fileName = path.basename(compilerPath, ".exe");

        expect(fileName).toBe(compiler);
    });

    it("writes type declarations with the ~ alias replaced", async () => {
        write(
            "src/index.ts",
            `import type { User } from "~/user.js"; export const getName = (user: User) => user.name;`
        );

        await tsCompile({ cwd });

        const outputPath = path.join(cwd, "dist", "index.d.ts");
        const output = fs.readFileSync(outputPath, "utf8");

        expect(output).toContain(`from "./user.js"`);
        expect(output).toContain(`getName: (user: User) => string`);
    });

    it("fails and names the file, line and code of a type error", async () => {
        write("src/index.ts", `export const count: number = "one";`);

        const result = tsCompile({ cwd });
        const message = expect.stringMatching(/src\/index\.ts\(1,14\): error TS2322/);

        await expect(result).rejects.toMatchObject({ message });
    });

    it("writes no files when it only checks types", async () => {
        write("src/index.ts", `export const count = 1;`);

        await tsCompile({ cwd, checkOnly: true });

        const outputPath = path.join(cwd, "dist");
        const exists = fs.existsSync(outputPath);

        expect(exists).toBe(false);
    });

    it("does not reuse the build info of the other compiler", async () => {
        write("src/index.ts", `export const count = 1;`);

        const otherFlag = compiler === "tsrs" ? "false" : "true";
        vi.stubEnv("WEBINY_BUILD_TSRS", otherFlag);
        await tsCompile({ cwd, checkOnly: true });
        const before = listBuildInfoFiles();

        vi.stubEnv("WEBINY_BUILD_TSRS", flag);
        await tsCompile({ cwd, checkOnly: true });
        const after = listBuildInfoFiles();

        expect(before).toHaveLength(1);
        expect(after).toHaveLength(2);
    });
});
