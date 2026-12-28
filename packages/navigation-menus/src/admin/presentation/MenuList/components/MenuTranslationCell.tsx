import React from "react";
import { ProgressBar } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as CheckIcon } from "@webiny/icons/check.svg";
import type { MenuListRow } from "~/admin/presentation/MenuList/abstractions.js";
import { ContextTranslation } from "./ContextTranslation.js";

export interface MenuTranslationCellProps {
    row: MenuListRow;
}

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
            // Also a live publish-mode copy with untranslated titles.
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
