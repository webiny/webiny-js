import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rspack } from "@rspack/core";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createStartupLibrariesPlugin } from "../bundling/function/startupLibrariesPlugin.js";

describe("startupLibrariesPlugin", () => {
    let cwd: string;

    const write = (file: string, content: string) => {
        const filePath = path.join(cwd, file);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, content);
    };

    const build = async (files: Record<string, string>): Promise<string[]> => {
        for (const [file, content] of Object.entries(files)) {
            write(file, content);
        }

        const compiler = rspack({
            mode: "production",
            target: "node",
            context: cwd,
            entry: "./src/index.js",
            output: { path: path.join(cwd, "build") },
            plugins: [createStartupLibrariesPlugin()]
        });

        return new Promise((resolve, reject) => {
            compiler.run((error, stats) => {
                compiler.close(() => {
                    if (error || !stats) {
                        return reject(error);
                    }
                    const { errors = [] } = stats.toJson({ all: false, errors: true });
                    resolve(errors.map(({ message }) => message));
                });
            });
        });
    };

    beforeEach(() => {
        const tmpDir = fs.realpathSync(os.tmpdir());
        cwd = fs.mkdtempSync(path.join(tmpDir, "startup-libraries-"));

        for (const library of ["ai", "nodemailer", "zod"]) {
            write(
                `node_modules/${library}/package.json`,
                JSON.stringify({ name: library, type: "module", main: "index.js" })
            );
            write(`node_modules/${library}/index.js`, `export const run = () => "${library}";`);
        }
    });

    afterEach(() => {
        fs.rmSync(cwd, { recursive: true, force: true });
    });

    it("should accept a library loaded inside a function", async () => {
        const errors = await build({
            "src/index.js": `export const handler = async () => { const { run } = await import("ai"); return run(); }; console.log(handler);`
        });

        expect(errors).toEqual([]);
    });

    it("should accept other libraries at startup", async () => {
        const errors = await build({
            "src/index.js": `import { run } from "zod"; console.log(run());`
        });

        expect(errors).toEqual([]);
    });

    it("should name the library and the file that imports it at startup", async () => {
        const errors = await build({
            "src/index.js": `import { mail } from "./mail.js"; import { ask } from "./ask.js"; console.log(mail(), ask());`,
            "src/mail.js": `import { run } from "nodemailer"; export const mail = () => run();`,
            "src/ask.js": `export const ask = async () => { const { run } = await import("nodemailer"); return run(); };`
        });

        expect(errors).toHaveLength(1);
        expect(errors[0]).toContain(`"nodemailer" loads every time the API starts`);
        expect(errors[0]).toContain("src/mail.js");
        expect(errors[0]).not.toContain("src/ask.js");
    });

    it("should find a library that comes in through another package", async () => {
        const errors = await build({
            "node_modules/zod/index.js": `import { run as ask } from "ai"; export const run = () => ask();`,
            "src/index.js": `import { run } from "zod"; console.log(run());`
        });

        expect(errors).toHaveLength(1);
        expect(errors[0]).toContain(`"ai" loads every time the API starts`);
        expect(errors[0]).toContain("node_modules/zod/index.js");
    });

    it("should accept a startup import inside code that is itself loaded on demand", async () => {
        const errors = await build({
            "src/index.js": `export const handler = () => import("./mail.js"); console.log(handler);`,
            "src/mail.js": `import { run } from "nodemailer"; export const mail = () => run();`
        });

        expect(errors).toEqual([]);
    });
});
