import React from "react";
import { CollapsibleSidePanelHeader } from "@webiny/admin-ui";
import { ReactComponent as FormIcon } from "@webiny/icons/edit_note.svg";
import { ShowChangesButton } from "../compareMode/ShowChangesButton.js";

interface FormPaneHeaderProps {
    /** Collapses the form pane. A pane that cannot collapse leaves it out. */
    onCollapse?: () => void;
}

/**
 * "Form" over the entry's form, with "Show changes", which turns compare mode on in the same pane.
 */
export const FormPaneHeader = ({ onCollapse }: FormPaneHeaderProps) => {
    return (
        <div className={"shrink-0 px-sm pt-sm"}>
            <CollapsibleSidePanelHeader
                label={"Form"}
                side={"left"}
                icon={<FormIcon />}
                onCollapse={onCollapse}
                actions={<ShowChangesButton />}
                className={"px-sm"}
            />
        </div>
    );
};
