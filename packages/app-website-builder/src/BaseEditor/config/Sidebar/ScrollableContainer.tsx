import React from "react";
import { ScrollArea } from "@webiny/admin-ui";

// The editor layout's height (`--wb-editor-reserved-height` is what an app's own bars above the
// editor take, see `Layout`), less the editor's top bar and the sidebar's tabs.
export const ScrollableContainer = ({ children }: any) => {
    return (
        <ScrollArea
            className={
                "h-[calc(100vh-var(--wb-editor-reserved-height,0px)-var(--spacing-header)-65px)]"
            }
        >
            {children}
        </ScrollArea>
    );
};
