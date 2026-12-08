import { Asset } from "~/delivery/AssetDelivery/Asset.js";
import { AssetFactory as AssetFactoryAbstraction } from "./abstractions.js";
import { type IAssetFactory } from "./abstractions.js";

class AssetFactoryImpl implements IAssetFactory {
    create(data: AssetFactoryAbstraction.AssetData): AssetFactoryAbstraction.Asset {
        return new Asset(data);
    }
}

export const AssetFactory = AssetFactoryAbstraction.createImplementation({
    implementation: AssetFactoryImpl,
    dependencies: []
});
