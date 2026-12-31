import objectHash from "object-hash";
import path from "node:path";
import { Crop } from "~/domain/image/Crop.js";
import type { AssetCrop } from "./imageTypes.js";

const SUPPORTED_TRANSFORMABLE_IMAGES = ["jpg", "jpeg", "png", "webp"];

const parseKey = (key: string) => {
    const filename = path.basename(key);
    const dirname = path.dirname(key);

    return { filename, dirname };
};

// An optional per-file crop signature segment. Keeps un-cropped keys unchanged
// (backward compatible) while giving cropped files their own cache namespace, so
// changing a file's crop invalidates its derivatives.
const cropSegment = (cropSignature?: string): string => {
    return cropSignature ? `${cropSignature}/` : "";
};

const getOptimizedImageKeyPrefix = (key: string, cropSignature?: string): string => {
    const { filename, dirname } = parseKey(key);

    return `${dirname}/optimized/${cropSegment(cropSignature)}${filename}`;
};

const getOptimizedTransformedImageKeyPrefix = (
    key: string,
    transformationsHash: string,
    cropSignature?: string
): string => {
    const { filename, dirname } = parseKey(key);

    return `${dirname}/optimized/${cropSegment(cropSignature)}${transformationsHash}-${filename}`;
};

/** @deprecated Use `Crop.from(crop).signature()`. Kept for external packages that import it. */
const getCropSignature = (crop?: AssetCrop): string | undefined => {
    return Crop.from(crop).signature();
};

interface GetImageKeyParams {
    key: string;
    transformations?: any;
    cropSignature?: string;
}

const getImageKey = ({ key, transformations, cropSignature }: GetImageKeyParams): string => {
    if (!transformations) {
        return getOptimizedImageKeyPrefix(key, cropSignature);
    }

    return getOptimizedTransformedImageKeyPrefix(key, objectHash(transformations), cropSignature);
};

export {
    SUPPORTED_TRANSFORMABLE_IMAGES,
    getImageKey,
    getCropSignature,
    getOptimizedImageKeyPrefix,
    getOptimizedTransformedImageKeyPrefix
};
