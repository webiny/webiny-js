import React from "react";
import { ReactComponent as ImageIcon } from "@webiny/icons/image.svg";
import { ReactComponent as UploadIcon } from "@webiny/icons/upload.svg";
import { cn, Icon, IconButton, Tooltip } from "@webiny/admin-ui";

interface AvatarImageTriggerProps {
    onSelectItem: () => void;
    /** Opens the browser's file dialog to upload an avatar from the computer. */
    onUpload: () => void;
    disabled?: boolean;
}

const AvatarImageTrigger = ({ onSelectItem, onUpload, disabled }: AvatarImageTriggerProps) => {
    return (
        <div
            data-role={"select-image"}
            className={cn([
                "size-[128px]",
                "flex justify-center items-center gap-xs",
                "bg-neutral-strong"
            ])}
        >
            <Tooltip
                content={"Upload from computer"}
                trigger={
                    <IconButton
                        icon={
                            <Icon
                                icon={<UploadIcon />}
                                label={"Upload from computer"}
                                size={"lg"}
                                color={"neutral-light"}
                            />
                        }
                        variant={"ghost-negative"}
                        size={"lg"}
                        onClick={onUpload}
                        disabled={disabled}
                    />
                }
            />
            <Tooltip
                content={"Select from library"}
                trigger={
                    <IconButton
                        icon={
                            <Icon
                                icon={<ImageIcon />}
                                label={"Select from library"}
                                size={"lg"}
                                color={"neutral-light"}
                            />
                        }
                        variant={"ghost-negative"}
                        size={"lg"}
                        onClick={onSelectItem}
                        disabled={disabled}
                    />
                }
            />
        </div>
    );
};

export { AvatarImageTrigger };
