import fs from "fs";
import os from "os";
import path from "path";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { execaSync } from "execa";
import { PulumiError } from "~/PulumiError.js";
import { PulumiPluginInstaller } from "~/PulumiPluginInstaller.js";

vi.mock("execa", () => ({ execaSync: vi.fn() }));

const CLOUDFLARE = { name: "cloudflare", packageName: "@pulumi/cloudflare" };
const PULUMI_BINARY = "/store/cli/pulumi";

describe("PulumiPluginInstaller", () => {
    const run = vi.mocked(execaSync);
    let pulumiFolder: string;
    let installer: PulumiPluginInstaller;

    const yarnAnswers = (answer: object) => {
        const result = { failed: false, stdout: "", stderr: "", shortMessage: "", ...answer };
        run.mockReturnValueOnce(result as unknown as ReturnType<typeof execaSync>);
    };

    const writePlugin = (folderName: string) => {
        const pluginFolder = path.join(pulumiFolder, "plugins", folderName);
        fs.mkdirSync(pluginFolder, { recursive: true });
        const binaryPath = path.join(pluginFolder, "pulumi-resource-cloudflare");
        fs.writeFileSync(binaryPath, "");
    };

    const pulumiCalls = () => run.mock.calls.filter(([file]) => file === PULUMI_BINARY);

    beforeEach(() => {
        run.mockReset();
        const prefix = path.join(os.tmpdir(), "pulumi-plugin-installer-");
        pulumiFolder = fs.mkdtempSync(prefix);
        installer = new PulumiPluginInstaller({ pulumiFolder, pulumiBinaryPath: PULUMI_BINARY });
    });

    afterEach(() => {
        fs.rmSync(pulumiFolder, { recursive: true, force: true });
    });

    it("installs the named plugin at the version of the project's package", () => {
        yarnAnswers({ stdout: '"@pulumi/cloudflare@npm:6.10.0"' });

        installer.ensureInstalled(CLOUDFLARE);

        expect(run.mock.calls[0]).toEqual([
            "yarn",
            ["info", "@pulumi/cloudflare", "-A", "-R", "--name-only", "--json"],
            { reject: false }
        ]);
        expect(pulumiCalls()).toEqual([
            [
                PULUMI_BINARY,
                ["plugin", "install", "resource", "cloudflare", "6.10.0"],
                {
                    stdio: "inherit",
                    env: { PULUMI_HOME: pulumiFolder, PULUMI_SKIP_UPDATE_CHECK: "true" }
                }
            ]
        ]);
    });

    it("skips a plugin that is already there", () => {
        writePlugin("resource-cloudflare-v6.10.0");
        yarnAnswers({ stdout: '"@pulumi/cloudflare@npm:6.10.0"' });

        installer.ensureInstalled(CLOUDFLARE);

        expect(pulumiCalls()).toEqual([]);
    });

    it("installs the plugin when only another version is there", () => {
        writePlugin("resource-cloudflare-v6.9.0");
        yarnAnswers({ stdout: '"@pulumi/cloudflare@npm:6.10.0"' });

        installer.ensureInstalled(CLOUDFLARE);

        expect(pulumiCalls()).toHaveLength(1);
    });

    it("names the missing package when the project doesn't have it", () => {
        yarnAnswers({
            failed: true,
            stdout: "Usage Error: No package matched your request\n\n$ yarn info ..."
        });

        const install = () => installer.ensureInstalled(CLOUDFLARE);

        const message =
            'Could not find the "@pulumi/cloudflare" package in this project. Its version decides which version of the Pulumi "cloudflare" plugin to install. Please ensure it is installed.';
        expect(install).toThrow(new PulumiError(message));
        expect(pulumiCalls()).toEqual([]);
    });

    it("gives yarn's own reason when yarn fails for something else", () => {
        yarnAnswers({
            failed: true,
            shortMessage: "Command failed with ENOENT: yarn"
        });

        const install = () => installer.ensureInstalled(CLOUDFLARE);

        expect(install).toThrow(
            'Could not determine the version of the "@pulumi/cloudflare" package.\nCommand failed with ENOENT: yarn'
        );
        expect(pulumiCalls()).toEqual([]);
    });
});
