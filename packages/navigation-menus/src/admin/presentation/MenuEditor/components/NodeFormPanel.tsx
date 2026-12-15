import React from "react";
import { useCallback } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Card } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import { SimpleForm } from "@webiny/app-admin/components/SimpleForm/index.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import { FieldErrorFocus } from "./FieldErrorFocus.js";
import { HeaderActions } from "./HeaderActions.js";
import { ListPreviewWidget } from "./ListPreviewWidget.js";
import { NodeFormFields } from "./NodeFormFields.js";
import type { NodeFormProps } from "./NodeFormProps.js";

// The DOM changes after which a pending focus is tried again: a field rendered or enabled.
const FOCUS_RETRY_OPTIONS: MutationObserverInit = {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["disabled", "aria-disabled"]
};
const EMPTY_TEXT = "Select a node to edit it.";

export interface NodeFormPanelProps {
    presenter: MenuEditorPresenter.Interface;
}

/** A focus request the form could not take yet, for the node it was made on. */
interface PendingFocus {
    nodeId: string;
    request: number;
}

/**
 * The content of the editor's right panel: the selected node's
 * form.
 */
export const NodeFormPanel = createReactiveComponent(({ presenter }: NodeFormPanelProps) => {
    const { vm } = presenter.nodeForm;
    const { node } = vm;
    const nodeId = node?.id ?? null;
    const fields = useRef<HTMLDivElement>(null);
    const pending = useRef<PendingFocus | null>(null);
    const focusErrorRequest = presenter.focusErrorRequest;
    /*
     * The request at mount counts as handled: selecting a node or a remount never moves the focus.
     * A load that applied kept issues leaves its request open, so the first mount focuses them.
     */
    let initialRequest = focusErrorRequest;
    if (presenter.openedWithIssues) {
        initialRequest = focusErrorRequest - 1;
    }
    const handledRequest = useRef(initialRequest);
    const focusPending = useCallback(() => {
        const container = fields.current;
        if (!pending.current || !container) {
            return;
        }
        if (presenter.vm.readOnly) {
            pending.current = null;
            return;
        }
        const focus = new FieldErrorFocus(container);
        if (focus.focus(presenter.nodeForm.vm.issueKeys)) {
            pending.current = null;
        }
    }, [presenter]);
    /*
     * After a rejected save selected the first flagged node: its first wrapper with an issue, in
     * DOM order, takes the focus. A form still loading takes it once its control is there.
     */
    useEffect(() => {
        if (handledRequest.current === focusErrorRequest) {
            return;
        }
        handledRequest.current = focusErrorRequest;
        presenter.acknowledgeOpenedIssues();
        if (presenter.vm.readOnly || nodeId === null) {
            return;
        }
        pending.current = { nodeId, request: focusErrorRequest };
        focusPending();
    }, [presenter, focusErrorRequest, nodeId, focusPending]);
    // Another node, any click or focus change, or unmounting ends a pending focus.
    useEffect(() => {
        if (pending.current && pending.current.nodeId !== nodeId) {
            pending.current = null;
        }
        const container = fields.current;
        if (!container) {
            return;
        }
        const retry = new MutationObserver(() => focusPending());
        retry.observe(container, FOCUS_RETRY_OPTIONS);
        const drop = (): void => {
            pending.current = null;
        };
        document.addEventListener("focusin", drop, true);
        document.addEventListener("mousedown", drop, true);
        return () => {
            retry.disconnect();
            document.removeEventListener("focusin", drop, true);
            document.removeEventListener("mousedown", drop, true);
        };
    }, [nodeId, focusPending]);
    if (!node) {
        return <EmptyState size={"sm"} title={EMPTY_TEXT} />;
    }
    const title = node.title || vm.typeLabel;
    const formProps: NodeFormProps = { presenter, node, vm };

    const card = (
        <Card
            icon={<Card.Icon icon={vm.typeIcon ?? <CategoryIcon />} label={vm.typeLabel} />}
            title={
                <>
                    <Heading level={4}>{title}</Heading>
                    <Tag content={vm.headerTag} variant={"neutral-muted"} />
                    {vm.queryInvalid ? (
                        <Tag
                            content={vm.queryInvalid.tag}
                            variant={
                                vm.queryInvalid.confirmed ? "destructive-light" : "warning-light"
                            }
                        />
                    ) : null}
                </>
            }
            description={vm.breadcrumb || undefined}
            actions={<HeaderActions {...formProps} />}
            actionsPosition={"header"}
            elevation={"small"}
        >
            <div ref={fields}>
                <NodeFormFields {...formProps} />
            </div>
        </Card>
    );
    if (!presenter.listPreview.vm.visible) {
        return <SimpleForm size={"lg"}>{card}</SimpleForm>;
    }
    /*
     * A list node: the form and its preview side by side, wrapping when narrow; nothing sits
     * under them. One frame for both, wide enough for the
     * two columns, so a wrapped preview has the form's width.
     */
    return (
        <SimpleForm size={"xl"}>
            <div className={"flex flex-wrap gap-md items-start"}>
                <div className={"flex-[3_1_520px] min-w-0"}>{card}</div>
                <div className={"flex-[2_1_300px] min-w-0"}>
                    <ListPreviewWidget
                        preview={presenter.listPreview}
                        hideLoad={vm.queryInvalid?.confirmed === false}
                    />
                </div>
            </div>
        </SimpleForm>
    );
});
