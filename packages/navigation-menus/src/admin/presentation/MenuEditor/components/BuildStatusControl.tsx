import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Link } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import type { ButtonProps } from "@webiny/admin-ui";
import type { TagProps } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "../abstractions.js";
import type { BuildStatusKind } from "../BuildStatus/abstractions.js";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";
import { TextWithTimeView } from "./TextWithTimeView.js";

const BUILDING_TEXT = "Building…";
const STOP_TEXT = "Stop";
const DETAILS_TEXT = "Details";
const REBUILD_TEXT = "Rebuild";

type TagKind = Exclude<BuildStatusKind, "building">;

const TAG_VARIANTS: Record<TagKind, TagProps["variant"]> = {
    identifierInUse: "destructive-light",
    failed: "destructive-light",
    stopped: "neutral-muted",
    live: "success-light",
    notBuilt: "neutral-muted"
};

/*
 * "Rebuild" per status: tertiary after a failure or a
 * stop, ghost when built; never built names no variant, so it keeps the ghost one. An identifier
 * in use has no rebuild.
 */
const REBUILD_VARIANTS: Record<TagKind, ButtonProps["variant"] | null> = {
    identifierInUse: null,
    failed: "tertiary",
    stopped: "tertiary",
    live: "ghost",
    notBuilt: "ghost"
};

export interface BuildStatusControlProps {
    presenter: MenuEditorPresenter.Interface;
}

interface BuildActionProps {
    enabled: boolean;
    reason: string | null;
    children: React.ReactElement;
}

const BuildAction = ({ enabled, reason, children }: BuildActionProps) => {
    if (enabled || !reason) {
        return children;
    }
    return <DisabledWithReason reason={reason}>{children}</DisabledWithReason>;
};

export const BuildStatusControl = createReactiveComponent(
    ({ presenter }: BuildStatusControlProps) => {
        const { build } = presenter;
        const { vm } = build;

        if (vm.kind === "building") {
            return (
                <>
                    {/* One-line Tag, as in the menu list: the Loader stacked its text and grew the toolbar. */}
                    <Tag variant={"neutral-muted"} content={BUILDING_TEXT} />
                    <BuildAction enabled={vm.canStop} reason={vm.rebuildDisabledReason}>
                        <Button
                            variant={"ghost"}
                            size={"sm"}
                            text={STOP_TEXT}
                            disabled={!vm.canStop}
                            onClick={() => void build.stop()}
                        />
                    </BuildAction>
                </>
            );
        }

        const rebuildVariant = REBUILD_VARIANTS[vm.kind];
        let tag: React.ReactNode = null;
        if (vm.tag) {
            tag = (
                <Tag
                    variant={TAG_VARIANTS[vm.kind]}
                    content={<TextWithTimeView value={vm.tag} />}
                />
            );
            if (vm.notBuiltReason) {
                tag = <Tooltip content={vm.notBuiltReason} trigger={tag} />;
            }
        }
        return (
            <>
                {tag}
                {vm.kind === "failed" ? (
                    <Link
                        to={""}
                        onClick={event => {
                            event.preventDefault();
                            build.openDetails();
                        }}
                    >
                        {DETAILS_TEXT}
                    </Link>
                ) : null}
                {rebuildVariant ? (
                    <BuildAction enabled={vm.canRebuild} reason={vm.rebuildDisabledReason}>
                        <Button
                            variant={rebuildVariant}
                            size={"sm"}
                            text={REBUILD_TEXT}
                            disabled={!vm.canRebuild}
                            onClick={() => void build.rebuild()}
                        />
                    </BuildAction>
                ) : null}
            </>
        );
    }
);
