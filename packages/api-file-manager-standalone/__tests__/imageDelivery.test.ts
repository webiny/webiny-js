import { ObjectStorage } from "@webiny/api-object-storage";
import { createLocalAssetDeliveryFeature } from "~/assetDelivery/feature.js";
import { describeImageDeliveryContract } from "./contracts/imageDeliveryContract.js";
import { storageBackends } from "./utils/storageBackends.js";

for (const backend of storageBackends) {
    describeImageDeliveryContract({
        name: backend.name,
        setup: () => backend.setup(),
        cleanup: () => backend.cleanup(),
        put: async (key, contents) => {
            await backend.storage().put(key, contents);
        },
        register: container => {
            container.registerInstance(ObjectStorage, backend.storage());
            createLocalAssetDeliveryFeature().register(container);
        }
    });
}
