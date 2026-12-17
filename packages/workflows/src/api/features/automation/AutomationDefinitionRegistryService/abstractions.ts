import { createAbstraction } from "@webiny/feature/api";
import type { AutomationDefinition } from "~/api/features/automation/AutomationDefinition/abstractions.js";

export interface IAutomationDefinitionRegistryService {
    get(id: string): AutomationDefinition.Interface | null;
    list(): AutomationDefinition.Interface[];
}

export const AutomationDefinitionRegistryService =
    createAbstraction<IAutomationDefinitionRegistryService>("AutomationDefinitionRegistryService");

export namespace AutomationDefinitionRegistryService {
    export type Interface = IAutomationDefinitionRegistryService;
}
