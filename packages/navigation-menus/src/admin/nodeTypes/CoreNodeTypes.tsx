import React from "react";
import { ReactComponent as GroupIcon } from "@webiny/icons/folder_open.svg";
import { ReactComponent as LinkIcon } from "@webiny/icons/link.svg";
import { NavigationMenusConfig } from "~/admin/config/NavigationMenusConfig.js";
import { ExternalNodeForm } from "./ExternalNodeForm.js";

const createExternalData = () => ({ url: "" });

const EXTERNAL_FIELD_LABELS = ["URL"];

export const CoreNodeTypes = () => {
    return (
        <NavigationMenusConfig>
            <NavigationMenusConfig.NodeType
                type={"group"}
                icon={<GroupIcon />}
                description={"No link. Holds children: a column, section or subheading."}
                linkless
            />
            <NavigationMenusConfig.NodeType
                type={"external"}
                icon={<LinkIcon />}
                description={"Any URL, optionally in a new tab."}
                form={ExternalNodeForm}
                defaultData={createExternalData}
                fieldLabels={EXTERNAL_FIELD_LABELS}
            />
        </NavigationMenusConfig>
    );
};
