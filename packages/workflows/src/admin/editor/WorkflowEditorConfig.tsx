import React from "react";
import { AdminConfig } from "@webiny/app-admin";
import { STEP_FORM_RENDERER } from "~/admin/editor/presentation/stepForm/stepFormRendererNames.js";
import { StepColourRenderer } from "~/admin/editor/presentation/stepForm/renderers/StepColourRenderer.js";
import { TeamsPickerRenderer } from "~/admin/editor/presentation/stepForm/renderers/TeamsPickerRenderer.js";
import { TransportCheckboxesRenderer } from "~/admin/editor/presentation/stepForm/renderers/TransportCheckboxesRenderer.js";
import { AutomationCardsRenderer } from "~/admin/editor/presentation/stepForm/renderers/AutomationCardsRenderer.js";
import { AiModelPickerRenderer } from "~/admin/editor/presentation/stepForm/renderers/AiModelPickerRenderer.js";
import { AiToolsRenderer } from "~/admin/editor/presentation/stepForm/renderers/AiToolsRenderer.js";
import { TestRoutingRenderer } from "~/admin/editor/presentation/stepForm/renderers/TestRoutingRenderer.js";
import { UserPickerRenderer } from "~/admin/editor/presentation/stepForm/renderers/UserPickerRenderer.js";
import { FolderPickerRenderer } from "~/admin/editor/presentation/stepForm/renderers/FolderPickerRenderer.js";
import { AssignmentStrategyRenderer } from "~/admin/editor/presentation/stepForm/renderers/AssignmentStrategyRenderer.js";
import { RequesterPickRenderer } from "~/admin/editor/presentation/stepForm/renderers/RequesterPickRenderer.js";
import { RoutingRulesRenderer } from "~/admin/editor/presentation/stepForm/renderers/RoutingRulesRenderer.js";

// The editor's field renderers, registered the way `app-file-manager/src/app.tsx` registers its own.
export const WorkflowEditorConfig = () => {
    return (
        <AdminConfig>
            <AdminConfig.Form.FieldRenderer
                name={STEP_FORM_RENDERER.colour}
                component={StepColourRenderer}
            />
            <AdminConfig.Form.FieldRenderer
                name={STEP_FORM_RENDERER.teams}
                component={TeamsPickerRenderer}
            />
            <AdminConfig.Form.FieldRenderer
                name={STEP_FORM_RENDERER.transports}
                component={TransportCheckboxesRenderer}
            />
            <AdminConfig.Form.FieldRenderer
                name={STEP_FORM_RENDERER.automations}
                component={AutomationCardsRenderer}
            />
            <AdminConfig.Form.FieldRenderer
                name={STEP_FORM_RENDERER.aiModel}
                component={AiModelPickerRenderer}
            />
            <AdminConfig.Form.FieldRenderer
                name={STEP_FORM_RENDERER.aiTools}
                component={AiToolsRenderer}
            />
            <AdminConfig.Form.FieldRenderer
                name={STEP_FORM_RENDERER.userPicker}
                component={UserPickerRenderer}
            />
            <AdminConfig.Form.FieldRenderer
                name={STEP_FORM_RENDERER.folderPicker}
                component={FolderPickerRenderer}
            />
            <AdminConfig.Form.FieldRenderer
                name={STEP_FORM_RENDERER.assignmentStrategy}
                component={AssignmentStrategyRenderer}
            />
            <AdminConfig.Form.FieldRenderer
                name={STEP_FORM_RENDERER.requesterPick}
                component={RequesterPickRenderer}
            />
            <AdminConfig.Form.FieldRenderer
                name={STEP_FORM_RENDERER.routingRules}
                component={RoutingRulesRenderer}
            />
            <AdminConfig.Form.FieldRenderer
                name={`element:${STEP_FORM_RENDERER.testRouting}`}
                component={TestRoutingRenderer}
            />
        </AdminConfig>
    );
};
