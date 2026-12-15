import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Icon } from "@webiny/admin-ui";
import type { CmsModel } from "@webiny/app-headless-cms/types.js";
import { normalizeIcon } from "@webiny/app-headless-cms/utils/normalizeIcon.js";
import { ReactComponent as DevicesOtherIcon } from "@webiny/icons/devices_other.svg";

export interface ModelIconProps {
    model: Pick<CmsModel, "name" | "icon"> | undefined;
    fallbackLabel: string;
}

export const ModelIcon = ({ model, fallbackLabel }: ModelIconProps) => {
    const icon = model ? normalizeIcon(model.icon) : null;
    if (icon && model) {
        return (
            <Icon
                icon={<FontAwesomeIcon icon={icon} />}
                label={model.name}
                size="sm"
                color="neutral-light"
            />
        );
    }

    return (
        <Icon
            icon={<DevicesOtherIcon />}
            label={model?.name ?? fallbackLabel}
            size="sm"
            color="neutral-light"
        />
    );
};
