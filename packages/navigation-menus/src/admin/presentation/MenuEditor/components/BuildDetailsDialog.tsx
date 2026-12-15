import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { TagProps } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { BuildLanguageState } from "~/admin/presentation/MenuEditor/BuildStatus/abstractions.js";
import { BuildAction } from "./BuildAction.js";
import { LanguageLineText } from "./LanguageLineText.js";

const TITLE = "Build details";
const REBUILD_TEXT = "Rebuild menu";

const TAGS: Record<BuildLanguageState, string> = {
    live: "Live",
    failed: "Failed",
    notBuilt: "Not built"
};

const TAG_VARIANTS: Record<BuildLanguageState, TagProps["variant"]> = {
    live: "success-light",
    failed: "destructive-light",
    notBuilt: "neutral-muted"
};

export interface BuildDetailsDialogProps {
    presenter: MenuEditorPresenter.Interface;
}

/**
 * The build status per group language; "Rebuild menu" (tertiary) closes it and rebuilds.
 */
export const BuildDetailsDialog = createReactiveComponent(
    ({ presenter }: BuildDetailsDialogProps) => {
        const { build } = presenter;
        const { vm } = build;

        const rebuild = (
            <Button
                variant={"tertiary"}
                size={"sm"}
                text={REBUILD_TEXT}
                disabled={!vm.canRebuild}
                onClick={() => {
                    build.closeDetails();
                    void build.rebuild();
                }}
            />
        );

        return (
            <Dialog
                open={true}
                onOpenChange={open => {
                    if (!open) {
                        build.closeDetails();
                    }
                }}
                title={TITLE}
                actions={
                    <BuildAction enabled={vm.canRebuild} reason={vm.rebuildDisabledReason}>
                        {rebuild}
                    </BuildAction>
                }
            >
                <List>
                    {vm.languages.map(line => (
                        <List.Item
                            key={line.menuId}
                            title={line.label}
                            description={<LanguageLineText line={line} />}
                            actions={
                                <Tag
                                    variant={TAG_VARIANTS[line.state]}
                                    content={TAGS[line.state]}
                                />
                            }
                        />
                    ))}
                </List>
                {vm.failedExplanation ? (
                    <Text as={"div"} size={"sm"}>
                        {vm.failedExplanation}
                    </Text>
                ) : null}
            </Dialog>
        );
    }
);
