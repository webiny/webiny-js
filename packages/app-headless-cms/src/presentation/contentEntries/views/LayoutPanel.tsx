import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { FormLayoutTree } from "@webiny/app-admin";
import { LayoutTreeFeature } from "@webiny/app-admin";
import { CollapsibleSidePanel } from "@webiny/admin-ui";
import { CollapsibleSidePanelHeader } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { Switch } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as SearchIcon } from "@webiny/icons/search.svg";
import { ReactComponent as LayersIcon } from "@webiny/icons/layers.svg";
import { useContentEntryFormPresenter } from "~/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { usePanelOpen } from "./usePanelOpen.js";

/**
 * The left column of the entry editor: the fields of the entry as a tree, with a search box that
 * filters it. Collapses to a rail, and remembers that choice across entries.
 */
export const LayoutPanel = createReactiveComponent(() => {
    const { vm } = useContentEntryFormPresenter();
    const { presenter: layoutTree } = useFeature(LayoutTreeFeature);
    const [open, setOpen] = usePanelOpen("cms-entry-editor/layout-panel");

    if (!vm.form) {
        return null;
    }

    return (
        <CollapsibleSidePanel
            open={open}
            label={"Layout"}
            side={"left"}
            icon={<LayersIcon />}
            width={264}
            bordered={true}
            onExpand={() => setOpen(true)}
            className={"h-full bg-neutral-base"}
        >
            <div className={"flex h-full flex-col bg-neutral-base"}>
                <div className={"shrink-0 p-sm pb-0"}>
                    <CollapsibleSidePanelHeader
                        label={"Layout"}
                        side={"left"}
                        icon={<LayersIcon />}
                        onCollapse={() => setOpen(false)}
                        className={"px-sm"}
                    />
                </div>
                <div className={"shrink-0 px-sm pb-sm"}>
                    <Input
                        value={layoutTree.vm.query}
                        onChange={(value: string) => layoutTree.setQuery(value)}
                        onEscape={() => layoutTree.setQuery("")}
                        placeholder={"Search fields..."}
                        aria-label={"Search fields"}
                        variant={"secondary"}
                        size={"md"}
                        startIcon={<Icon icon={<SearchIcon />} label={"Search fields"} />}
                    />
                    {layoutTree.vm.hasChanges ? (
                        <div className={"flex items-center gap-sm px-xs pt-sm"}>
                            <div className={"shrink-0"}>
                                <Switch
                                    checked={layoutTree.vm.changedOnly}
                                    onChange={checked => layoutTree.setChangedOnly(checked)}
                                    aria-label={"Changed fields only"}
                                />
                            </div>
                            <Text size={"sm"} className={"flex-1 text-neutral-primary"}>
                                Changed fields only
                            </Text>
                            <Text size={"sm"} className={"text-neutral-strong"}>
                                {layoutTree.vm.changeCount === 1
                                    ? "1 change"
                                    : `${layoutTree.vm.changeCount} changes`}
                            </Text>
                        </div>
                    ) : null}
                </div>
                <div className={"min-h-0 flex-1 overflow-y-auto px-xs pb-md"}>
                    <FormLayoutTree form={vm.form} />
                </div>
            </div>
        </CollapsibleSidePanel>
    );
});
