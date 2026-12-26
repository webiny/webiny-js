import React from "react";
import { createFieldRenderer } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { RoutingRulesList } from "./routingRules/RoutingRulesList.js";
import "../stepFormRendererNames.js";

export const RoutingRulesRenderer = createFieldRenderer<"workflowRoutingRules">(({ field }) => {
    return <RoutingRulesList field={field} />;
});
