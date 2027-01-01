import { CloudRegion } from "@webiny/project-extensions-cloudflare/databases/CloudRegion.js";
import type { Cloud } from "@webiny/project-extensions-cloudflare/databases/CloudRegion.js";

/*
 * How a branch's host names its region: the cloud, the region as that cloud writes it, and a number.
 * PlanetScale documents its regions but not its hosts: only AWS's format was seen on a real one.
 */
const HOST_PATTERNS: Record<Cloud, RegExp> = {
    aws: /^aws-([a-z]+(?:-[a-z]+)+-\d+)(?:-\d+)?\./,
    gcp: /^gcp-([a-z]+-[a-z]+\d+)(?:-\d+)?\./,
    azure: /^azure-([a-z]+\d*)(?:-\d+)?\./
};

// The cloud region a branch runs in.
export class PlanetScaleRegion {
    static fromHost(host: string): CloudRegion | undefined {
        for (const cloud of CloudRegion.CLOUDS) {
            const match = host.match(HOST_PATTERNS[cloud]);
            if (match) {
                return CloudRegion.of(cloud, match[1]);
            }
        }
        return undefined;
    }
}
