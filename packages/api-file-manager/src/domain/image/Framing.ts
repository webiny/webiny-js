import objectHash from "object-hash";
import type {
    AssetImageMetadata,
    ImageRequestOptions
} from "~/features/assetDelivery/assetTypes/image/imageTypes.js";
import { Crop } from "./Crop.js";
import { ImageOrientation } from "./ImageOrientation.js";

type FramingOptions = Pick<ImageRequestOptions, "crop" | "focal" | "aspectRatio">;

export class Framing {
    private static readonly SIGNATURE_LENGTH = 16;

    private constructor(
        public readonly crop: Crop,
        public readonly focal: FramingOptions["focal"],
        public readonly aspectRatio: number | undefined,
        // Used for the signature only. The pixels are turned by the tag in the file itself.
        private readonly orientation: ImageOrientation
    ) {}

    static from(options: FramingOptions, imageMetadata?: AssetImageMetadata): Framing {
        const crop = Crop.from(options.crop ?? imageMetadata?.crop);
        const orientation = ImageOrientation.from(imageMetadata?.orientation);

        return new Framing(crop, options.focal, options.aspectRatio, orientation);
    }

    isWholeImage(): boolean {
        return this.crop.isEmpty() && this.aspectRatio === undefined;
    }

    /*
     * Names the folder of the cached copies. Copies of rotated photos made before the rotation was
     * applied are wrong, so only a file known to be upright keeps the keys used until then: none for
     * the whole image, and the signature of the crop when there is only a crop.
     */
    signature(): string | undefined {
        const { focal, aspectRatio } = this;
        const crop = this.crop.isEmpty() ? undefined : this.crop.insets;

        if (!this.orientation.isKnownUpright()) {
            const orientation = this.orientation.toString();
            return this.hash({ crop, focal, aspectRatio, orientation });
        }
        if (this.isWholeImage()) {
            return undefined;
        }
        if (focal === undefined && aspectRatio === undefined) {
            return this.crop.signature();
        }
        return this.hash({ crop, focal, aspectRatio });
    }

    private hash(value: object): string {
        return objectHash(value).slice(0, Framing.SIGNATURE_LENGTH);
    }
}
