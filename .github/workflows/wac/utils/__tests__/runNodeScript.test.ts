import fs from "fs";
import os from "os";
import path from "path";
import { spawnSync } from "child_process";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { runNodeScript } from "../runNodeScript.js";

const REPO_ROOT = path.join(import.meta.dirname, "../../../../..");

describe("runNodeScript", () => {
    let tmpDir: string;
    let outputFile: string;

    beforeEach(() => {
        const systemTmpDir = os.tmpdir();
        const tmpDirPrefix = path.join(systemTmpDir, "run-node-script-");
        tmpDir = fs.mkdtempSync(tmpDirPrefix);
        outputFile = path.join(tmpDir, "output");
        fs.writeFileSync(outputFile, "");
    });

    afterEach(() => {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    // GitHub writes the `run` value to a file and runs it with `bash -e`.
    const runStep = (command: string) => {
        const stepFile = path.join(tmpDir, "step.sh");
        fs.writeFileSync(stepFile, command);

        const { status } = spawnSync("bash", ["-e", stepFile], {
            cwd: REPO_ROOT,
            env: { ...process.env, GITHUB_OUTPUT: outputFile }
        });

        return { status, output: fs.readFileSync(outputFile, "utf8") };
    };

    const listChangedPackages = (files: string[]) => {
        const stdin = JSON.stringify(files);
        const command = runNodeScript("listChangedPackages", "", {
            stdin,
            outputAs: "changed-packages"
        });

        return runStep(command);
    };

    it("lists the changed packages when the file list is larger than an argument can be", () => {
        // About 2 MB, which is over the limit on Linux and on macOS.
        const files = Array.from({ length: 40000 }, (_, index) => {
            return `packages/${index % 2 ? "admin-ui" : "utils"}/src/some/folder/File${index}.ts`;
        });

        expect(listChangedPackages(files)).toEqual({
            status: 0,
            output: 'changed-packages=["utils","admin-ui"]\n'
        });
    });

    it("does not let the shell read the file names", () => {
        expect(listChangedPackages(["packages/utils/it's $(exit 1) `exit 1`.ts"])).toEqual({
            status: 0,
            output: 'changed-packages=["utils"]\n'
        });
    });

    it("lists no packages when no file changed", () => {
        expect(listChangedPackages([])).toEqual({ status: 0, output: "changed-packages=[]\n" });
    });

    it("passes the params together with stdin", () => {
        const command = runNodeScript("listChangedPackages", "--flag", { stdin: "[]" });

        expect(command).toContain("listChangedPackages.js '--flag' <<");
    });

    it("fails the step when the script fails", () => {
        const command = runNodeScript("listVitestTestCommands", '["ddb", ]', {
            outputAs: "vitest-test-commands"
        });
        const { status, output } = runStep(command);

        expect(status).not.toBe(0);
        expect(output).toBe("");
    });
});
