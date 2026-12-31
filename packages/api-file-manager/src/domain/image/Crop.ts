import objectHash from "object-hash";
import type { AssetCrop } from "~/features/assetDelivery/assetTypes/image/imageTypes.js";

export class Crop {
    private static readonly SIGNATURE_LENGTH = 16;

    private constructor(public readonly insets: AssetCrop | undefined) {}

    static from(insets: AssetCrop | undefined): Crop {
        return new Crop(insets);
    }

    isEmpty(): boolean {
        const { insets } = this;
        return (
            !insets ||
            (insets.top === 0 && insets.left === 0 && insets.bottom === 0 && insets.right === 0)
        );
    }

    /*
     * Names the folder of the cached copies, so it must stay the same for the same insets.
     * An empty crop has none: its copies are those of the whole image.
     */
    signature(): string | undefined {
        if (!this.insets || this.isEmpty()) {
            return undefined;
        }
        return objectHash(this.insets).slice(0, Crop.SIGNATURE_LENGTH);
    }
}
