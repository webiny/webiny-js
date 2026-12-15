import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { TimeAgo } from "@webiny/admin-ui";
import type { TagProps } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "../abstractions.js";
import type { BuildLanguageLine } from "../BuildStatus/abstractions.js";
import type { BuildLanguageState } from "../BuildStatus/abstractions.js";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";

const TITLE = "Build details";
const REBUILD_TEXT = "Rebuild menu";
const LABEL_SEPARATOR = ", ";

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

const explanationText = (failedLabels: string[]): string =>
    `Rebuild runs the whole menu: it retries ${failedLabels.join(
        LABEL_SEPARATOR
    )} and rebuilds the live languages.`;

export interface BuildDetailsDialogProps {
    presenter: MenuEditorPresenter.Interface;
}

interface LanguageLineTextProps {
    line: BuildLanguageLine;
}

const LanguageLineText = ({ line }: LanguageLineTextProps) => {
    if (line.state === "failed") {
        return <>{`Failed: ${line.errorMessage ?? ""} The previous version stays live.`}</>;
    }
    if (line.state === "live") {
        return (
            <>
                {"Live · built "}
                {line.builtAt ? <TimeAgo datetime={line.builtAt} /> : null}
            </>
        );
    }
    return (
        <>
            {TAGS.notBuilt}
            {line.reason ? (
                <Text as={"div"} size={"sm"}>
                    {line.reason}
                </Text>
            ) : null}
        </>
    );
};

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
                    vm.canRebuild || !vm.rebuildDisabledReason ? (
                        rebuild
                    ) : (
                        <DisabledWithReason reason={vm.rebuildDisabledReason}>
                            {rebuild}
                        </DisabledWithReason>
                    )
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
                {vm.failedLabels.length > 0 ? (
                    <Text as={"div"} size={"sm"}>
                        {explanationText(vm.failedLabels)}
                    </Text>
                ) : null}
            </Dialog>
        );
    }
);
