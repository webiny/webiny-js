import type { ExtensionHosting } from "./hostingType.js";
import type { HostingType } from "./hostingType.js";

/*
 * The project's hosting type, as the `webiny` bin of `@webiny/cli-aws` or `@webiny/cli-standalone`
 * sets it in `WEBINY_HOSTING_TYPE`. Unset (a config rendered outside the CLI, such as in a test):
 * AWS. Any other value is an error, so a mistyped hosting type never runs as AWS.
 */
export class ProjectHosting {
    private static readonly ENV_VARIABLE = "WEBINY_HOSTING_TYPE";
    private static readonly DEFAULT: HostingType = "aws";
    private static readonly LABELS: Record<HostingType, string> = {
        aws: "AWS",
        standalone: "standalone",
        cloudflare: "Cloudflare"
    };

    private constructor(readonly type: HostingType) {}

    static fromEnv(): ProjectHosting {
        const value = process.env[ProjectHosting.ENV_VARIABLE];
        if (!value) {
            return new ProjectHosting(ProjectHosting.DEFAULT);
        }

        const types = Object.keys(ProjectHosting.LABELS) as HostingType[];
        const type = types.find(type => type === value);
        if (!type) {
            throw new Error(
                `Unknown hosting type "${value}" in ${ProjectHosting.ENV_VARIABLE}. Valid hosting types: ${types.join(", ")}.`
            );
        }

        return new ProjectHosting(type);
    }

    /*
     * Throws if the current project's hosting type is not one an extension is for.
     *
     * `webiny/extensions` exposes one set of namespaces for every project, so `Infra.Vpc` can be
     * imported in a standalone project and `Infra.Core.Sqlite` in an AWS one. Rendering either in
     * the wrong project throws, instead of the extension being skipped because the hosting package
     * never registered its definition.
     *
     * When `WEBINY_HOSTING_TYPE` isn't set, nothing is checked. An unknown value throws for every
     * extension, those for all hosting types included.
     */
    static assertCurrentSupports(name: string, hosting: ExtensionHosting): void {
        if (!process.env[ProjectHosting.ENV_VARIABLE]) {
            return;
        }

        const projectHosting = ProjectHosting.fromEnv();
        projectHosting.assertSupportedBy(name, hosting);
    }

    isAws(): boolean {
        return this.type === "aws";
    }

    isStandalone(): boolean {
        return this.type === "standalone";
    }

    isCloudflare(): boolean {
        return this.type === "cloudflare";
    }

    assertSupportedBy(name: string, hosting: ExtensionHosting): void {
        if (hosting === "all") {
            return;
        }

        const supported: readonly HostingType[] = typeof hosting === "string" ? [hosting] : hosting;
        if (supported.includes(this.type)) {
            return;
        }

        const labels = supported.map(type => ProjectHosting.LABELS[type]);
        const list = new Intl.ListFormat("en", { type: "conjunction" }).format(labels);
        throw new Error(
            `"${name}" is only available in ${list} projects. This project's hosting type is "${this.type}".`
        );
    }
}
