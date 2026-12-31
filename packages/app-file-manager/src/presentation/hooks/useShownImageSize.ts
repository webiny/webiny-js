import { useMemo } from "react";
import { ShownImageSize } from "@webiny/app-admin/domain/ShownImageSize.js";
import type { FileItem } from "~/domain/types.js";

export function useShownImageSize(file: FileItem | null) {
    const image = file?.metadata?.image;

    return useMemo(() => {
        const size = ShownImageSize.fromMetadata(image);
        return { width: size.width ?? 0, height: size.height ?? 0 };
    }, [image]);
}
