import React from "react";
import { ReactComponent as AutoAwesomeIcon } from "@webiny/icons/auto_awesome.svg";
import { ReactComponent as BoltIcon } from "@webiny/icons/bolt.svg";
import { ReactComponent as ExtensionIcon } from "@webiny/icons/extension.svg";
import { ReactComponent as GroupIcon } from "@webiny/icons/group.svg";
import type { StepTypeIconName } from "~/admin/domain/workflow/StepType.js";

const ICONS: Record<StepTypeIconName, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
    group: GroupIcon,
    bolt: BoltIcon,
    auto_awesome: AutoAwesomeIcon,
    extension: ExtensionIcon
};

export interface StepTypeIconProps extends React.SVGProps<SVGSVGElement> {
    name: StepTypeIconName;
}

// A parent may resize the icon through `React.cloneElement`, so the props go to the SVG.
export const StepTypeIcon = ({ name, ...props }: StepTypeIconProps) => {
    const Icon = ICONS[name];
    return <Icon {...props} />;
};
