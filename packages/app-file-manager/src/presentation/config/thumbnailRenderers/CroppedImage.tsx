import * as React from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { Image } from "@webiny/app/components/index.js";
import { cn, getCroppedImageRenderStyles } from "@webiny/admin-ui";
import { useShownImageSize } from "~/presentation/hooks/useShownImageSize.js";
import type { FileItem } from "~/domain/types.js";

export interface CroppedImageProps {
    file: FileItem;
    /** Width passed to the delivery transform (`?width=`). */
    width: number;
    /** How the (cropped) image fits its slot. */
    fit: "cover" | "contain";
}

/**
 * A component of its own so that it mounts, and measures its box, when a file gets its
 * first crop while it's on screen.
 */
export const CroppedImage = ({ file, width, fit }: CroppedImageProps) => {
    const ref = useRef<HTMLDivElement>(null);
    const [box, setBox] = useState({ w: 0, h: 0 });
    const { width: imageWidth, height: imageHeight } = useShownImageSize(file);

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) {
            return;
        }
        const measure = () => {
            const rect = el.getBoundingClientRect();
            setBox({ w: rect.width, h: rect.height });
        };
        measure();
        if (typeof ResizeObserver === "undefined") {
            return;
        }
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const img = file.metadata?.image;

    const focalPoint = img?.focalPoint;
    const hotspot = focalPoint
        ? { x: focalPoint.x, y: focalPoint.y, width: 1, height: 1 }
        : undefined;

    const { wrapper, image } = getCroppedImageRenderStyles(
        imageWidth,
        imageHeight,
        img?.crop,
        hotspot,
        {
            boxWidth: box.w,
            boxHeight: box.h,
            fit
        }
    );

    return (
        <div
            ref={ref}
            className={cn("flex h-full w-full items-center justify-center overflow-hidden")}
        >
            <div style={wrapper}>
                <Image src={file.src} alt={file.name} transform={{ width }} style={image} />
            </div>
        </div>
    );
};
