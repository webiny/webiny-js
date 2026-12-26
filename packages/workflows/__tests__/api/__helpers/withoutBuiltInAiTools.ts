import { READ_TARGET_TOOL_NAME } from "~/api/features/aiTools/constants.js";
import { UPDATE_TARGET_FIELDS_TOOL_NAME } from "~/api/features/aiTools/constants.js";

export interface NamedTool {
    name: string;
}

export const BUILT_IN_AI_TOOL_NAMES = [READ_TARGET_TOOL_NAME, UPDATE_TARGET_FIELDS_TOOL_NAME];

export const withoutBuiltInAiTools = <TTool extends NamedTool>(tools: TTool[]): TTool[] => {
    return tools.filter(tool => !BUILT_IN_AI_TOOL_NAMES.includes(tool.name));
};
