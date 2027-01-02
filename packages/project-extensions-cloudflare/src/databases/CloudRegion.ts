import { z } from "zod";

const CLOUDS = ["aws", "gcp", "azure"] as const;

export type Cloud = (typeof CLOUDS)[number];

// The region of a cloud, as Cloudflare names it, e.g. `aws:eu-central-1`.
export class CloudRegion {
    static readonly CLOUDS = CLOUDS;

    // How a config sets one.
    static readonly schema = z
        .string()
        .regex(
            new RegExp(`^(${CLOUDS.join("|")}):[a-z0-9-]+$`),
            "Must be a cloud and its region, like `aws:eu-central-1`, `gcp:us-east4` or `azure:westeurope`."
        );

    private constructor(
        private readonly cloud: Cloud,
        private readonly name: string
    ) {}

    // `name` is the region as the cloud itself writes it.
    static of(cloud: Cloud, name: string): CloudRegion {
        return new CloudRegion(cloud, name);
    }

    toString(): string {
        return `${this.cloud}:${this.name}`;
    }
}
