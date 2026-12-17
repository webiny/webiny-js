import type { EditorStep } from "~/admin/editor/domain/types.js";

export type EditorStepPatch = Partial<Omit<EditorStep, "id" | "type">>;
