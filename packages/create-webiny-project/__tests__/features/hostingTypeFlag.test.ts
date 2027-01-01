import fs from "fs-extra";
import os from "os";
import path from "path";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { CreateWebinyProject } from "~/features/CreateWebinyProject.js";
import { EnsureValidHostingType } from "~/services/EnsureValidHostingType.js";
import type { CliParams } from "~/types.js";

const createCliParams = (projectName: string, hostingType: string): CliParams => ({
    projectName,
    force: false,
    template: "aws",
    templateOptions: null,
    assignToYarnrc: null,
    tag: "latest",
    interactive: false,
    log: "create-webiny-project-logs.txt",
    debug: false,
    cleanup: true,
    hostingType
});

describe("--hosting-type", () => {
    const originalCwd = process.cwd();
    let tmpDir: string;
    let printed: string[];

    beforeEach(() => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "webiny-hosting-type-"));
        process.chdir(tmpDir);

        printed = [];
        vi.spyOn(console, "error").mockImplementation(line => {
            printed.push(line);
        });
        vi.spyOn(process, "exit").mockImplementation(code => {
            throw new Error(`exit ${code}`);
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
        process.chdir(originalCwd);
        fs.removeSync(tmpDir);
    });

    it.each([
        ["aws", "aws"],
        ["standalone", "standalone"],
        ["server", "standalone"]
    ])("takes %s as %s", (flag, hostingType) => {
        const cliParams = createCliParams("my-project", flag);

        expect(new EnsureValidHostingType().execute(cliParams)).toBe(hostingType);
    });

    it.each([
        ["cloudflare", "Cloudflare hosting isn't available yet."],
        ["sever", `Unknown hosting type "sever".`]
    ])("stops on %s before creating anything", async (hostingType, message) => {
        const cliParams = createCliParams("my-project", hostingType);

        await expect(new CreateWebinyProject().execute(cliParams)).rejects.toThrow("exit 1");

        const output = printed.join("\n");
        expect(output).toContain(message);
        expect(output).toContain("aws, server (same as standalone)");
        expect(fs.readdirSync(tmpDir)).toEqual([]);
    });
});
