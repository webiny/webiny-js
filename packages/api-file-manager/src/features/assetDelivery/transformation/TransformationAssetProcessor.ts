import type { Container } from "@webiny/di";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { Asset } from "~/delivery/AssetDelivery/Asset.js";
import type { AssetRequest } from "~/delivery/AssetDelivery/AssetRequest.js";
import type { IAssetProcessor } from "../abstractions.js";
import { AssetType } from "../abstractions/AssetType.js";
import { RequestedImageFormat } from "~/domain/image/RequestedImageFormat.js";
import { ShortCache } from "./ShortCache.js";
import { VaryByAccept } from "./VaryByAccept.js";

export class TransformationAssetProcessor implements IAssetProcessor {
    constructor(private readonly container: Container) {}

    async process(assetRequest: AssetRequest, asset: Asset): Promise<Asset> {
        const { original, format } = assetRequest.getOptions();
        const logger = this.container.resolve(Logger);

        if (original) {
            logger.debug("Skip transformations; original asset was requested.");
            return asset;
        }

        const assetTypes = this.container.resolveAll(AssetType);
        const match = assetTypes.find(assetType => assetType.canHandle(asset));

        if (!match) {
            return asset;
        }

        const processed = await this.transform(match, assetRequest, asset);

        if (RequestedImageFormat.from(format).isNegotiated()) {
            processed.setOutputStrategy(strategy => strategy && new VaryByAccept(strategy));
        }

        return processed;
    }

    private async transform(
        assetType: AssetType.Interface,
        assetRequest: AssetRequest,
        asset: Asset
    ): Promise<Asset> {
        try {
            const handler = this.container.resolve(assetType.getHandlerAbstraction());
            return await handler.handle(assetRequest, asset);
        } catch (error) {
            const logger = this.container.resolve(Logger);
            logger.warn(
                { error },
                `Could not transform asset "${asset.getKey()}"; serving the original.`
            );
            // The failure can be temporary, so caches must not keep the original for a year.
            asset.setOutputStrategy(strategy => strategy && new ShortCache(strategy));
            return asset;
        }
    }
}
