import React, { useCallback } from "react";
import { useState } from "react";
import { set } from "dot-prop-immutable";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ReactComponent as EditIcon } from "@webiny/icons/edit.svg";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { ReactComponent as ArrowUpIcon } from "@webiny/icons/expand_less.svg";
import { ReactComponent as ArrowDownIcon } from "@webiny/icons/expand_more.svg";
import { Accordion } from "@webiny/admin-ui";
import { useConfirmationDialog } from "@webiny/app-admin";
import { useDialogs } from "@webiny/app-admin";
import { pullValueAtIndex } from "~/admin/plugins/arrayUtils.js";
import { pushValueAtIndex } from "~/admin/plugins/arrayUtils.js";
import { removeValueAtIndex } from "~/admin/plugins/arrayUtils.js";
import type { CmsDynamicZoneTemplate } from "~/types.js";
import type { CmsEditorFieldsLayout } from "~/types.js";
import type { CmsModelField } from "~/types.js";
import { FieldEditor } from "~/admin/components/FieldEditor/index.js";
import { normalizeIcon } from "~/utils/normalizeIcon.js";
import { EDIT_DZ_TEMPLATE_DIALOG } from "./EditTemplateDialog.js";

interface DynamicZoneTemplateProps {
    index: number;
    field: CmsModelField;
    template: CmsDynamicZoneTemplate;
    onChange: (field: CmsModelField) => void;
    open: boolean;
}

interface UpdateTemplate {
    (template: CmsDynamicZoneTemplate): void;
}

interface UpdateFieldsAndLayout {
    (params: { fields: CmsModelField[]; layout: CmsEditorFieldsLayout }): void;
}

const TEMPLATES_PATH = "settings.templates";

export const DynamicZoneTemplate = ({
    index,
    field,
    template,
    onChange,
    open
}: DynamicZoneTemplateProps) => {
    const { showConfirmation } = useConfirmationDialog({
        title: "Delete content template",
        message: "Are you sure you want to delete this content template?",
        acceptLabel: "Yes, I'm sure!"
    });

    const { openNamedDialog } = useDialogs();
    const [isOpen, setIsOpen] = useState(open);

    const templates = field.settings?.templates || [];
    const isFirst = index === 0;
    const isLast = index === templates.length - 1;

    const callbackDeps = [onChange, field, index, template.id];

    const updateTemplate = useCallback<UpdateTemplate>(params => {
        onChange(
            set(field, `${TEMPLATES_PATH}.${index}`, (tpl: CmsDynamicZoneTemplate) => {
                return { ...tpl, ...params };
            })
        );
    }, callbackDeps);

    const editTemplate = useCallback(() => {
        openNamedDialog(EDIT_DZ_TEMPLATE_DIALOG, {
            template,
            onTemplate: updateTemplate
        });
    }, [template, updateTemplate]);

    const updateFieldsAndLayout = useCallback<UpdateFieldsAndLayout>(
        params => {
            updateTemplate({ ...template, ...params });
        },
        [updateTemplate]
    );

    const moveTemplateUp = useCallback(() => {
        onChange(set(field, TEMPLATES_PATH, pullValueAtIndex(templates, index)));
    }, callbackDeps);

    const moveTemplateDown = useCallback(() => {
        onChange(set(field, TEMPLATES_PATH, pushValueAtIndex(templates, index)));
    }, callbackDeps);

    const deleteTemplate = useCallback(() => {
        showConfirmation(() => {
            onChange(set(field, TEMPLATES_PATH, removeValueAtIndex(templates, index)));
        });
    }, callbackDeps);

    const icon = normalizeIcon(template.icon);

    return (
        <Accordion.Item
            title={template.name}
            description={template.description}
            icon={icon ? <FontAwesomeIcon icon={icon} /> : undefined}
            open={isOpen}
            onOpenChange={setIsOpen}
            actions={
                <>
                    <Accordion.Item.Action
                        icon={<ArrowUpIcon />}
                        onClick={moveTemplateUp}
                        disabled={isFirst}
                    />
                    <Accordion.Item.Action
                        icon={<ArrowDownIcon />}
                        onClick={moveTemplateDown}
                        disabled={isLast}
                    />
                    <Accordion.Item.Action.Separator />
                    <Accordion.Item.Action icon={<EditIcon />} onClick={editTemplate} />
                    <Accordion.Item.Action icon={<DeleteIcon />} onClick={deleteTemplate} />
                </>
            }
        >
            <FieldEditor
                parent={field}
                fields={template.fields}
                layout={template.layout}
                onChange={updateFieldsAndLayout}
            />
        </Accordion.Item>
    );
};
