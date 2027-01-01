import React from "react";
import { Text } from "@webiny/admin-ui";
import type { TenantMovePanelPresenter } from "../abstractions.js";
import { MoveSection } from "./MoveSection.js";

interface MoveNoticeProps {
    notice: TenantMovePanelPresenter.Move["notices"][number];
}

/* Records that need root's attention, and why. */
export const MoveNotice = ({ notice }: MoveNoticeProps) => {
    return (
        <MoveSection title={notice.title}>
            <Text as={"div"}>{notice.explanation}</Text>
            <ul className={"flex flex-col gap-xs m-0 pl-md max-h-[240px] overflow-auto"}>
                {notice.items.map(item => (
                    <li key={item}>
                        <Text
                            as={"div"}
                            size={"sm"}
                            className={"first-letter:uppercase wrap-anywhere"}
                        >
                            {item}
                        </Text>
                    </li>
                ))}
            </ul>
            {notice.more ? (
                <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                    {notice.more}
                </Text>
            ) : null}
        </MoveSection>
    );
};
