import { createFeature } from "@webiny/feature/api";
import { LocalAssetDeliveryConfig } from "./abstractions.js";
import type { AssetDeliveryParams } from "./types.js";
import { LocalAssetResolver } from "./LocalAssetResolver.js";
import { LocalOutputStrategy } from "./LocalOutputStrategy.js";
import { LazyLocalSharpTransformImpl } from "./LazyLocalSharpTransform.js";

export const createLocalAssetDeliveryFeature = (params: AssetDeliveryParams = {}) => {
    return createFeature({
        name: "AssetDelivery/Local",
        register(container) {
            container.registerInstance(LocalAssetDeliveryConfig, {
                imageResizeWidths: params.imageResizeWidths ?? [
                    128, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840
                ],
                imageQuality: params.imageQuality ?? {}
            });

            container.register(LocalAssetResolver);
            container.register(LocalOutputStrategy);

            /*
             * Always registered: standalone serves files from the api process itself, so there is no
             * separate asset-delivery function to gate this on. `sharp` is still loaded lazily, the
             * first time an image is transformed.
             */
            container.register(LazyLocalSharpTransformImpl).inSingletonScope();
        }
    });
};
