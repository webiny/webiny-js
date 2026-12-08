import React from "react";
import { AdminConfig } from "@webiny/app-admin";
import { HasPermission } from "@webiny/app-admin";
import { useToggler } from "@webiny/app-admin";
import { ReactComponent as IntegrationIcon } from "@webiny/icons/integration_instructions.svg";
import { StarterKitConfigDialog } from "./StarterKitConfigDialog.js";

const { Menu } = AdminConfig;

export const Extension = React.memo(() => {
    const { on, toggleOn, toggleOff } = useToggler(false);

    return (
        <>
            <StarterKitConfigDialog open={on} onClose={toggleOff} />
            <HasPermission any={["dev-tools.*", "dev-tools.frontend-settings.*"]}>
                <Menu
                    name={"dev-tools.frontend"}
                    parent={"dev-tools"}
                    element={
                        <Menu.Item
                            text={"Configure Frontend"}
                            onClick={toggleOn}
                            icon={
                                <Menu.Link.Icon
                                    label={"Configure Frontend"}
                                    element={<IntegrationIcon />}
                                />
                            }
                        />
                    }
                />
            </HasPermission>
        </>
    );
});

Extension.displayName = "FrontendSettingsNavigationExtension";
