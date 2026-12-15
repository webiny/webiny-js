import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import { AutomationScope } from "~/shared/automation/AutomationScope.js";
import type { AutomationCardVm } from "~/admin/editor/presentation/stepDrawer/abstractions.js";
import { getSchemaDescription } from "./getSchemaDescription.js";

export interface AutomationCardsParams {
    definitions: AutomationDefinition[];
    // The workflow's model, e.g. `cms.article` or `wb.page`; null when no model is open (R284): nothing covers it.
    namespace: string | null;
    selectedId: string | null;
}

/*
 * The cards of the automation field (D35, R274): the definitions covering the workflow's model,
 * plus the stored one even when it does not cover it, so the field never points at a hidden card.
 */
export const getAutomationCards = (params: AutomationCardsParams): AutomationCardVm[] => {
    const { definitions, namespace, selectedId } = params;
    const cards: AutomationCardVm[] = [];

    for (const definition of definitions) {
        const covers =
            namespace !== null && AutomationScope.from(definition.models).covers([namespace]);
        if (!covers && definition.id !== selectedId) {
            continue;
        }
        cards.push({
            id: definition.id,
            name: definition.name,
            description: getSchemaDescription(definition.settingsSchema)
        });
    }

    return cards;
};
