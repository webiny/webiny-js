import chalk from "chalk";
import type { CliParams } from "../types.js";
import type { HostingType } from "../types.js";

const { red } = chalk;

export class EnsureValidHostingType {
    private static readonly AVAILABLE: readonly HostingType[] = ["aws", "standalone"];

    execute({ hostingType }: CliParams): HostingType {
        const available = EnsureValidHostingType.AVAILABLE.find(type => type === hostingType);
        if (available) {
            return available;
        }

        if (hostingType === "cloudflare") {
            console.error(red("Cloudflare hosting isn't available yet."));
        } else {
            console.error(red(`Unknown hosting type "${hostingType}".`));
        }

        const list = EnsureValidHostingType.AVAILABLE.join(", ");
        console.error(`Hosting types you can use with --hosting-type: ${list}.`);
        process.exit(1);
    }
}
