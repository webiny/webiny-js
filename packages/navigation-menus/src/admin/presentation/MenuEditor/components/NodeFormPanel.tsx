import React from "react";
import { useRef } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Card } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import { SimpleForm } from "@webiny/app-admin/components/SimpleForm/index.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { HeaderActions } from "./HeaderActions.js";
import { ListPreviewWidget } from "./ListPreviewWidget.js";
import { NodeFormFields } from "./NodeFormFields.js";
import type { NodeFormProps } from "./NodeFormProps.js";
import { useFieldErrorFocus } from "./useFieldErrorFocus.js";

const EMPTY_TEXT = "Select a node to edit it.";

export interface NodeFormPanelProps {
    presenter: MenuEditorPresenter.Interface;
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
    useFieldErrorFocus({ presenter, fields, nodeId });
    if (!node) {
        return <EmptyState size={"sm"} title={EMPTY_TEXT} />;
    }
    const title = presenter.nodeLabel(node);
    const formProps: NodeFormProps = { presenter, node, vm };

    const card = (
        <Card
            icon={<Card.Icon icon={vm.typeIcon ?? <CategoryIcon />} label={vm.typeLabel} />}
            title={
                <>
                    <Heading level={4} title={title} className={"line-clamp-2"}>
                        {title}
                    </Heading>
                    <Tag className={"shrink-0"} content={vm.headerTag} variant={"neutral-muted"} />
                    {vm.queryInvalid ? (
                        <Tag
                            className={"shrink-0"}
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
