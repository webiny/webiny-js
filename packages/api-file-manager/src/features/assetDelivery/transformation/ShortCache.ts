import type { Asset } from "~/delivery/AssetDelivery/Asset.js";
import type { AssetReply } from "~/delivery/AssetDelivery/abstractions/AssetReply.js";
import type { IAssetOutputStrategy } from "../abstractions.js";

const MAX_AGE_SECONDS = 60;

const LIFETIME_DIRECTIVES = [
    "max-age",
    "s-maxage",
    "stale-while-revalidate",
    "stale-if-error",
    "immutable"
];

export class ShortCache implements IAssetOutputStrategy {
    constructor(private readonly strategy: IAssetOutputStrategy) {}

    async output(asset: Asset): Promise<AssetReply> {
        const reply = await this.strategy.output(asset);

        reply.setHeaders(headers => {
            return headers.set("cache-control", (value = "") => ShortCache.shorten(value));
        });

        return reply;
    }

    private static shorten(cacheControl: string): string {
        const directives: string[] = [];
        let maxAge = MAX_AGE_SECONDS;

        for (const part of cacheControl.split(",")) {
            const directive = part.trim().toLowerCase();
            const [name, seconds] = directive.split("=");

            if (name === "max-age" && Number(seconds) < maxAge) {
                maxAge = Number(seconds);
            }
            if (name && !LIFETIME_DIRECTIVES.includes(name)) {
                directives.push(directive);
            }
        }

        return [...directives, `max-age=${maxAge}`].join(", ");
    }
}
