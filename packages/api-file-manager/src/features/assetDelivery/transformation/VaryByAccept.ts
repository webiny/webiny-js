import { VaryHeader } from "@webiny/api-kernel-core";
import type { Asset } from "~/delivery/AssetDelivery/Asset.js";
import type { AssetReply } from "~/delivery/AssetDelivery/abstractions/AssetReply.js";
import type { IAssetOutputStrategy } from "../abstractions.js";

export class VaryByAccept implements IAssetOutputStrategy {
    constructor(private readonly strategy: IAssetOutputStrategy) {}

    async output(asset: Asset): Promise<AssetReply> {
        const reply = await this.strategy.output(asset);

        reply.setHeaders(headers => {
            return headers.set("vary", value => {
                const vary = VaryHeader.from(value).add("accept");
                return vary.toString();
            });
        });

        return reply;
    }
}
