import React from "react";
import { ReactComponent as TrashIcon } from "@webiny/icons/delete.svg";
import { ReactComponent as EditIcon } from "@webiny/icons/edit.svg";
import { ReactComponent as UploadIcon } from "@webiny/icons/upload.svg";

import { Icon, IconButton, Tooltip, cn, type FileItemFormatted } from "@webiny/admin-ui";

/*
 * The file picker asks for every preview at 128 pixels wide. A wide image then comes back too short
 * for the square, and `object-cover` scales it up. 256 covers the crop and a 2x screen.
 */
const PREVIEW_WIDTH = "256";

class AvatarPreviewUrl {
    static from(url: string): string {
        // A picked file that is not saved yet. Its object URL loads only exactly as it was created.
        if (url.startsWith("blob:")) {
            const [objectUrl] = url.split("?");
            return objectUrl;
        }
        if (!url.includes("width=")) {
            return url;
        }
        const parsed = new URL(url, window.location.origin);
        parsed.searchParams.set("width", PREVIEW_WIDTH);
        return parsed.toString();
    }
}

interface AvatarImagePreviewProps {
    value: FileItemFormatted;
    onReplaceItem: any;
    onRemoveItem: any;
    /** Opens the browser's file dialog to upload another avatar from the computer. */
    onUpload: () => void;
    disabled?: boolean;
}

const AvatarImagePreview = ({
    value,
    onReplaceItem,
    onRemoveItem,
    onUpload,
    disabled
}: AvatarImagePreviewProps) => {
    const src = AvatarPreviewUrl.from(value.url);
    return (
        <div className={"w-full flex-1"}>
            <div className={cn("size-[128px] mx-auto relative overflow-hidden")}>
                <div className={"size-full"}>
                    <img src={src} alt={value.name} className={"object-cover size-full"} />
                </div>
                <div
                    className={cn([
                        "flex justify-center items-center gap-xs size-full",
                        "absolute top-0 left-0",
                        "bg-neutral-xstrong/90",
                        "opacity-0 hover:opacity-100 transition-opacity"
                    ])}
                >
                    <Tooltip
                        content={"Upload another image"}
                        trigger={
                            <IconButton
                                icon={
                                    <Icon
                                        icon={<UploadIcon />}
                                        label={"Upload another image"}
                                        size={"md"}
                                        color={"neutral-light"}
                                    />
                                }
                                variant={"ghost-negative"}
                                size={"sm"}
                                onClick={onUpload}
                                disabled={disabled}
                            />
                        }
                    />
                    {onReplaceItem && (
                        <Tooltip
                            content={"Select another image from library"}
                            trigger={
                                <IconButton
                                    icon={
                                        <Icon
                                            icon={<EditIcon />}
                                            label={"Select another image from library"}
                                            size={"md"}
                                            color={"neutral-light"}
                                        />
                                    }
                                    variant={"ghost-negative"}
                                    size={"sm"}
                                    onClick={onReplaceItem}
                                    disabled={disabled}
                                />
                            }
                        ></Tooltip>
                    )}
                    {onRemoveItem && (
                        <Tooltip
                            content={"Remove image"}
                            trigger={
                                <IconButton
                                    icon={
                                        <Icon
                                            icon={<TrashIcon />}
                                            label={"Remove"}
                                            size={"md"}
                                            color={"neutral-light"}
                                        />
                                    }
                                    variant={"ghost-negative"}
                                    size={"sm"}
                                    onClick={onRemoveItem}
                                    disabled={disabled}
                                />
                            }
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

export { AvatarImagePreview, type AvatarImagePreviewProps };
