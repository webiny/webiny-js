import React from "react";
import type { FileManagerFileItem, FileManagerOnChange } from "@webiny/app-admin";
import { FileManager } from "@webiny/app-admin";
import { ShownImageSize } from "@webiny/app-admin/domain/ShownImageSize.js";
import type { FmFile } from "~/features/shared/types.js";
import { FileManagerView } from "./FileManagerView.js";

const formatFileItem = (file: FmFile): FileManagerFileItem => {
    const size = ShownImageSize.fromMetadata(file.metadata?.image);

    return {
        id: file.id,
        src: file.src,
        name: file.name,
        type: file.type,
        size: file.size,
        width: size.width,
        height: size.height,
        extensions: file.extensions,
        metadata: file.metadata
    };
};

export const FileManagerRendererDecorator = FileManager.Renderer.createDecorator(() => {
    return function FileManagerRendererImpl(props) {
        const { onChange, onClose, multiple, accept, scope, overlay = true } = props;

        const handleChange = (files: FmFile[]) => {
            if (!onChange || !files.length) {
                return;
            }

            if (multiple) {
                (onChange as FileManagerOnChange<FileManagerFileItem[]>)(files.map(formatFileItem));
            } else {
                (onChange as FileManagerOnChange<FileManagerFileItem>)(formatFileItem(files[0]));
            }

            if (onClose) {
                onClose();
            }
        };

        return (
            <FileManagerView
                overlay={overlay}
                onChange={handleChange}
                onClose={onClose}
                multiple={multiple}
                accept={accept}
                scope={scope}
                // Rendered by the FileManager component (a picker, or embedded in a screen), never
                // on the File Manager's own route.
                syncRoute={false}
            />
        );
    };
});
