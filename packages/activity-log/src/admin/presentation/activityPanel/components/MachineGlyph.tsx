import React from "react";
import { ReactComponent as BoltIcon } from "@webiny/icons/bolt.svg";
import { ReactComponent as KeyIcon } from "@webiny/icons/key.svg";
import { ReactComponent as SettingsIcon } from "@webiny/icons/settings.svg";
import { ReactComponent as SmartToyIcon } from "@webiny/icons/smart_toy.svg";
import type { MachineIcon } from "~/admin/domain/ActorDescription.js";

interface MachineGlyphProps {
    icon: MachineIcon;
}

/**
 * What stands in for a face when a machine acted: an API key, an AI or automation step of a
 * review, or the system.
 */
export const MachineGlyph = ({ icon }: MachineGlyphProps) => {
    if (icon === "key") {
        return <KeyIcon />;
    }

    if (icon === "ai") {
        return <SmartToyIcon />;
    }

    if (icon === "automation") {
        return <BoltIcon />;
    }

    return <SettingsIcon />;
};
