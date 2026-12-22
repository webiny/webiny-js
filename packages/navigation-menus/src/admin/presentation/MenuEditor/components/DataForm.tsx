import React from "react";
import { useCallback } from "react";
import { useRef } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { KeptFormState } from "~/admin/config/KeptFormState.js";
import type { NodeFormProps } from "./NodeFormProps.js";

type DataFormSlot = "form" | "leadForm";

interface DataFormProps extends NodeFormProps {
    slot: DataFormSlot;
}

/**
 * The registration's `data` form or lead form; the server's data issues as
 * `errors`. Keyed by node id, so two nodes of one type never share form state.
 */
export const DataForm = createReactiveComponent(({ presenter, node, vm, slot }: DataFormProps) => {
    const nodeId = node.id;
    const renderedNode = useRef(node);
    renderedNode.current = node;
    /*
     * Stable (`NodeDataFormProps`): a form may list them in its effects. `onChange` writes to the
     * selected node; `onTargetTitle` is bound to this node.
     */
    const onChange = useCallback(
        (data: Record<string, unknown>, targetTitle?: string | null) =>
            presenter.nodeForm.setData(data, targetTitle),
        [presenter]
    );
    const onTargetTitle = useCallback(
        (title: string | null) => {
            // A title belongs to the target the form showed: the node may be retargeted since.
            const rendered = renderedNode.current;
            const readFor = rendered.id === nodeId ? rendered : undefined;
            presenter.nodeForm.setTargetTitle(nodeId, title, readFor);
        },
        [presenter, nodeId]
    );
    const languageLabel = useCallback(
        (code: string | null) => presenter.languageLabel(code),
        [presenter]
    );
    const onKeep = useCallback(
        (state: KeptFormState | null) => presenter.keepForm(nodeId, state),
        [presenter, nodeId]
    );
    const Form = presenter.vm.nodeTypes.find(item => item.type === node.type)?.config?.[slot];
    if (!Form) {
        return null;
    }
    return (
        <Form
            key={node.id}
            node={node}
            data={node.data}
            onChange={onChange}
            errors={vm.issues.data}
            readOnly={vm.kind === "readOnly"}
            language={presenter.vm.language}
            onTargetTitle={onTargetTitle}
            languageLabel={languageLabel}
            onKeep={onKeep}
            kept={presenter.keptState(nodeId)}
            showUnfinished={presenter.showsUnfinished(nodeId)}
            saveAttempt={presenter.saveAttempt}
        />
    );
});
