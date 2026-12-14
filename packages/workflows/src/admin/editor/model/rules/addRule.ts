import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";

export const addRule = (rules: RuleValue[], rule: RuleValue): RuleValue[] => {
    return [...rules, rule];
};
