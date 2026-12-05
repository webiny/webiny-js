import React from "react";
import { ProgressBar, Tag, Text } from "@webiny/admin-ui";
import { ReactComponent as CheckIcon } from "@webiny/icons/check.svg";
import type { MenuListRow } from "../abstractions.js";

export interface MenuTranslationCellProps {
    row: MenuListRow;
}

/** A root kept as context: the same states as text, muted (designer answer 5). */
const ContextTranslation = ({ row }: MenuTranslationCellProps) => {
    const translation = row.translation;
    let text: string;
    switch (translation.kind) {
        case "original":
            text = "Original";
            break;
        case "noCopies":
            text = "No copies";
            break;
        case "notEditableYet":
            text = "Not editable yet";
            break;
        case "upToDate":
            text = "Up to date";
            break;
        case "broken":
            text = `${translation.count} broken`;
            break;
        default:
            text = `${translation.toTranslate} to translate`;
    }
    return <Text className={"text-neutral-strong"}>{text}</Text>;
};

export const MenuTranslationCell = ({ row }: MenuTranslationCellProps) => {
    if (row.context) {
        return <ContextTranslation row={row} />;
    }
    const translation = row.translation;
    switch (translation.kind) {
        case "original":
            return <Text>{"Original"}</Text>;
        case "noCopies":
            return <Text>{"No copies"}</Text>;
        case "notEditableYet":
            return <Text>{"Not editable yet"}</Text>;
        case "upToDate":
            return <Tag variant={"success-light"} icon={<CheckIcon />} content={"Up to date"} />;
        case "broken":
            return <Tag variant={"destructive-light"} content={`${translation.count} broken`} />;
        default:
            // Also a live publish-mode copy with untranslated titles (designer answer 16).
            return (
                <>
                    <ProgressBar value={translation.percent} />
                    <Text as={"div"} size={"sm"}>
                        {`${translation.toTranslate} to translate`}
                    </Text>
                </>
            );
    }
};
