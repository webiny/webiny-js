import React from "react";
import { ReactComponent as ImageIcon } from "@webiny/icons/image.svg";
import { cn } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";

interface AvatarImageTriggerProps {
    onSelectItem: () => void;
    disabled?: boolean;
}

const AvatarImageTrigger = ({ onSelectItem, disabled }: AvatarImageTriggerProps) => {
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
