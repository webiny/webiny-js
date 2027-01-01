import chalk from "chalk";
import type { CliParams } from "../types.js";
import type { HostingType } from "../types.js";

const { red } = chalk;

export class EnsureValidHostingType {
    /** What `--hosting-type` accepts. `server` is a friendlier name for `standalone`. */
    private static readonly ACCEPTED: ReadonlyMap<string, HostingType> = new Map([
        ["aws", "aws"],
        ["server", "standalone"],
        ["standalone", "standalone"]
    ]);

    /** Returns the hosting type itself, never an alias. */
    execute({ hostingType }: CliParams): HostingType {
        const accepted = EnsureValidHostingType.ACCEPTED.get(hostingType);
        if (accepted) {
            return accepted;
        }

        if (hostingType === "cloudflare") {
            console.error(red("Cloudflare hosting isn't available yet."));
        } else {
            console.error(red(`Unknown hosting type "${hostingType}".`));
        }

        console.error(
            "Hosting types you can use with --hosting-type: aws, server (same as standalone)."
        );
        process.exit(1);
    }
}
