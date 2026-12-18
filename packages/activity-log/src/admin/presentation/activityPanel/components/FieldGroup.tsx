import React from "react";
import { Icon } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import { ReactComponent as SubdirectoryIcon } from "@webiny/icons/subdirectory_arrow_right.svg";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { FieldChip } from "./FieldChip.js";

interface FieldGroupProps {
    group: ActivityPanelPresenter.FieldGroup;
}

/**
 * The fields of one save that share a path, with the path said once above them. A deep path elides
 * its middle and carries its depth beside it, so shortening never hides how far down a change was;
 * the whole path is on hover.
 */
export const FieldGroup = ({ group }: FieldGroupProps) => {
    let path: React.ReactNode = null;

    if (group.pathLabel !== "") {
        let depth: React.ReactNode = null;

        if (group.depth !== "") {
            depth = <Tag variant={"neutral-light"} content={group.depth} />;
        }

        path = (
            <Tooltip
                content={group.fullPath}
                trigger={
                    <div className={"mb-xxs flex items-center gap-xxs text-neutral-strong"}>
                        <Icon
                            size={"sm"}
                            label={"inside"}
                            icon={<SubdirectoryIcon />}
                            className={"shrink-0 fill-neutral-strong"}
                        />
                        <Text size={"sm"} className={"truncate"}>
                            {group.pathLabel}
                        </Text>
                        {depth}
                    </div>
                }
            />
        );
    }

    return (
        <div className={"min-w-0"}>
            {path}
            <div className={"flex flex-wrap gap-xxs"}>
                {group.fields.map((field, index) => (
                    <FieldChip
                        key={`${field.text}-${field.operation ?? ""}-${index}`}
                        field={field}
                    />
                ))}
            </div>
        </div>
    );
};
