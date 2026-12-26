import type { HostingType } from "./hostingType.js";

/**
 * The project's hosting type, as the `webiny` bin of `@webiny/cli-aws` or `@webiny/cli-standalone`
 * sets it in `WEBINY_HOSTING_TYPE`. Unset (a config rendered outside the CLI, such as in a test):
 * AWS.
 */
export class ProjectHosting {
    private static readonly ENV_VARIABLE = "WEBINY_HOSTING_TYPE";
    private static readonly DEFAULT: HostingType = "aws";

    private constructor(private readonly type: HostingType) {}

    static fromEnv(): ProjectHosting {
        const value = process.env[ProjectHosting.ENV_VARIABLE];
        return new ProjectHosting(value === "standalone" ? "standalone" : ProjectHosting.DEFAULT);
    }

    isStandalone(): boolean {
        return this.type === "standalone";
    }
}
