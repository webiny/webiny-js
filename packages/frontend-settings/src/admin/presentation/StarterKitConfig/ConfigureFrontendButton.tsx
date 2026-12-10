import React from "react";
import { useToggler } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import type { ButtonProps } from "@webiny/admin-ui";
import { ReactComponent as IntegrationIcon } from "@webiny/icons/integration_instructions.svg";
import { HasPermission } from "~/admin/presentation/security/HasPermission.js";
import { StarterKitConfigDialog } from "./StarterKitConfigDialog.js";

type ConfigureFrontendButtonProps = Pick<ButtonProps, "variant" | "size">;

/**
 * Opens the Configure Frontend dialog, for screens that need a frontend and found none. Renders
 * nothing for a user who can't change the frontend settings.
 */
export const ConfigureFrontendButton = ({
    variant = "secondary",
    size = "md"
}: ConfigureFrontendButtonProps) => {
    const { on, toggleOn, toggleOff } = useToggler(false);

    return (
        <HasPermission entity={"frontend-settings"}>
            <Button
                variant={variant}
                size={size}
                icon={<IntegrationIcon />}
                text={"Configure Frontend"}
                onClick={toggleOn}
            />
            <StarterKitConfigDialog open={on} onClose={toggleOff} />
        </HasPermission>
    );
};
