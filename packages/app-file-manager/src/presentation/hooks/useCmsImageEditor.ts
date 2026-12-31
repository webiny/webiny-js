import { useCallback, useState } from "react";
import { useSnackbar } from "@webiny/app-admin";
import { useContainer } from "@webiny/app";
import type { ImageEditorValue } from "@webiny/admin-ui";
import { GetFileUseCase } from "~/features/getFile/abstractions.js";
import { UpdateFileUseCase } from "~/features/updateFile/abstractions.js";
import { useShownImageSize } from "~/presentation/hooks/useShownImageSize.js";
import type { FileItem } from "~/domain/types.js";

const IMAGE_URL = /\.(jpe?g|png|webp|avif|gif)$/i;

/** Whether a stored file URL points at a raster image we can crop (SVGs excluded). */
export const isEditableImageUrl = (url: string | undefined): url is string => {
    return !!url && IMAGE_URL.test(url.split("?")[0]);
};

/**
 * Resolve a File's id from its public URL. File keys are `{id}/{filename}` and the
 * URL is `{srcPrefix}{key}`, so the id is the second-to-last path segment (this is
 * the same convention the asset-delivery ObjectKey relies on).
 */
const parseFileId = (url: string): string | undefined => {
    const clean = url.split("?")[0].replace(/\/+$/, "");
    const parts = clean.split("/").filter(Boolean);
    return parts.length >= 2 ? parts[parts.length - 2] : undefined;
};

export function useCmsImageEditor() {
    const { showSnackbar } = useSnackbar();
    const container = useContainer();
    const getFileUseCase = container.resolve(GetFileUseCase);
    const updateFileUseCase = container.resolve(UpdateFileUseCase);

    const [open, setOpen] = useState(false);
    const [file, setFile] = useState<FileItem | null>(null);
    const { width, height } = useShownImageSize(file);

    const openFor = useCallback(
        async (url: string) => {
            const id = parseFileId(url);
            if (!id) {
                showSnackbar("Could not resolve the image to edit.");
                return;
            }
            const result = await getFileUseCase.execute({ id });
            if (result.isFail()) {
                showSnackbar(result.error.message);
                return;
            }
            setFile(result.value);
            setOpen(true);
        },
        [getFileUseCase, showSnackbar]
    );

    const close = useCallback(() => setOpen(false), []);

    const save = useCallback(
        async (edit: ImageEditorValue) => {
            if (!file) {
                return;
            }
            const metadata: Record<string, any> = { ...file.metadata };
            const image: Record<string, any> = { ...metadata.image };

            image.crop = edit.crop ?? undefined;
            image.focalPoint = edit.hotspot ? { x: edit.hotspot.x, y: edit.hotspot.y } : undefined;
            image.alt = edit.alt ?? undefined;
            image.caption = edit.caption ?? undefined;

            metadata.image = image;

            const result = await updateFileUseCase.execute({ id: file.id, data: { metadata } });
            if (result.isFail()) {
                showSnackbar(result.error.message);
                return;
            }
            showSnackbar("Image settings saved.");
            setFile(result.value);
        },
        [file, updateFileUseCase, showSnackbar]
    );

    return {
        open,
        openFor,
        close,
        file,
        image: { src: file?.src ?? "", width, height },
        save
    };
}
