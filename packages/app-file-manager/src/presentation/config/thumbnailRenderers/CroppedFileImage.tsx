import * as React from "react";
import { Image } from "@webiny/app/components/index.js";
import { useShownImageSize } from "~/presentation/hooks/useShownImageSize.js";
import { CroppedImage, type CroppedImageProps } from "./CroppedImage.js";

interface CroppedFileImageProps extends CroppedImageProps {
    /** Class applied to the `<Image>` when there is no crop (original behavior). */
    fallbackClassName?: string;
}

const isFullCrop = (crop: any): boolean => {
    return !crop || (crop.top === 0 && crop.left === 0 && crop.bottom === 0 && crop.right === 0);
};

/**
 * Renders a File Manager image thumbnail/preview honoring the saved crop (and, for
 * `cover`, the hotspot). Falls back to the plain image when the file has no crop,
 * so un-edited files render exactly as before.
 */
export const CroppedFileImage = ({
    file,
    width,
    fit,
    fallbackClassName
}: CroppedFileImageProps) => {
    const shownSize = useShownImageSize(file);

    if (isFullCrop(file.metadata?.image?.crop) || shownSize.width <= 0 || shownSize.height <= 0) {
        return (
            <Image
                src={file.src}
                alt={file.name}
                transform={{ width }}
                className={fallbackClassName}
            />
        );
    }

    return <CroppedImage file={file} width={width} fit={fit} />;
};
