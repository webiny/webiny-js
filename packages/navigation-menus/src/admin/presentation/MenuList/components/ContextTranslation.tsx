import React from "react";
import { Text } from "@webiny/admin-ui";
import type { MenuListRow } from "~/admin/presentation/MenuList/abstractions.js";

export interface ContextTranslationProps {
    row: MenuListRow;
}

export const ContextTranslation = ({ row }: ContextTranslationProps) => {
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
