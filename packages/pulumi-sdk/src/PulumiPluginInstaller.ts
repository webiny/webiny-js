import path from "path";
import { execaSync } from "execa";
import fs from "fs-extra";
import { PulumiError } from "./PulumiError.js";

export interface PulumiPlugin {
    name: string;
    packageName: string;
}

export interface PulumiPluginInstallerParams {
    pulumiFolder: string;
    pulumiBinaryPath: string;
}

export class PulumiPluginInstaller {
    constructor(private readonly params: PulumiPluginInstallerParams) {}

    ensureInstalled(plugin: PulumiPlugin) {
        const version = PulumiPluginInstaller.getPackageVersion(plugin);
        if (this.isInstalled(plugin, version)) {
            return;
        }

        const { pulumiFolder, pulumiBinaryPath } = this.params;
        execaSync(pulumiBinaryPath, ["plugin", "install", "resource", plugin.name, version], {
            stdio: "inherit",
            env: {
                PULUMI_HOME: pulumiFolder,
                PULUMI_SKIP_UPDATE_CHECK: "true"
            }
        });
    }

    private isInstalled(plugin: PulumiPlugin, version: string) {
        // Pulumi names plugin directories with a "v" prefix (e.g. resource-aws-v7.25.0).
        const binaryPath = path.join(
            this.params.pulumiFolder,
            "plugins",
            `resource-${plugin.name}-v${version}`,
            `pulumi-resource-${plugin.name}`
        );

        return fs.pathExistsSync(binaryPath);
    }

    private static getPackageVersion({ name, packageName }: PulumiPlugin) {
        const result = execaSync(
            "yarn",
            ["info", packageName, "-A", "-R", "--name-only", "--json"],
            { reject: false }
        );

        const match = result.stdout.match(/npm:(.*?)"/);
        if (!result.failed && match) {
            return match[1];
        }

        // Yarn exits with a usage error, printed to stdout, when the project doesn't have the package.
        if (!result.failed || result.stdout.includes("No package matched")) {
            throw new PulumiError(
                `Could not find the "${packageName}" package in this project. Its version decides which version of the Pulumi "${name}" plugin to install. Please ensure it is installed.`
            );
        }

        const output = [result.shortMessage, result.stdout, result.stderr];
        const reason = output.filter(Boolean).join("\n");
        throw new PulumiError(
            `Could not determine the version of the "${packageName}" package.\n${reason}`
        );
    }
}
