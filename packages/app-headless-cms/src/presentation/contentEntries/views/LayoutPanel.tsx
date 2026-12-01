import React, { useState } from "react";
import { observer } from "mobx-react-lite";
import { CollapsiblePanel, FormLayoutTree } from "@webiny/app-admin";
import { Icon, Input } from "@webiny/admin-ui";
import { ReactComponent as SearchIcon } from "@webiny/icons/search.svg";
import { useContentEntryFormPresenter } from "~/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { usePanelOpen } from "./usePanelOpen.js";

/**
 * The left column of the entry editor: the fields of the entry as a tree, with a search box that
 * filters it. Collapses to a strip, and remembers that choice across entries.
 */
export const LayoutPanel = observer(() => {
    const { vm } = useContentEntryFormPresenter();
    const [open, setOpen] = usePanelOpen("cms-entry-editor/layout-panel");
    const [query, setQuery] = useState("");

    if (!vm.form) {
        return null;
    }

    return (
        <CollapsiblePanel
            title={"Layout"}
            side={"left"}
            width={264}
            open={open}
            onOpenChange={setOpen}
        >
            <div className={"flex h-full flex-col"}>
                <div className={"shrink-0 px-sm pb-sm"}>
                    <Input
                        value={query}
                        onChange={value => setQuery(value as unknown as string)}
                        onEscape={() => setQuery("")}
                        placeholder={"Search fields..."}
                        aria-label={"Search fields"}
                        variant={"secondary"}
                        size={"md"}
                        startIcon={<Icon icon={<SearchIcon />} label={"Search fields"} />}
                    />
                </div>
                <div className={"min-h-0 flex-1 overflow-y-auto px-xs pb-md"}>
                    <FormLayoutTree form={vm.form} query={query} />
                </div>
            </div>
        </CollapsiblePanel>
    );
});
