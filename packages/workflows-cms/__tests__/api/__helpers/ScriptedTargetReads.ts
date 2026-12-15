import type { Container } from "@webiny/di";
import { CmsEntryTargetReader } from "~/api/features/target/CmsEntryTargetReader/index.js";

export const targetReads: string[] = [];

export const targetBatchReads: string[][] = [];

export const throwingTargetRevisions = new Set<string>();

export const missingTargetRevisions = new Set<string>();

export const mismatchedTargetRevisions = new Set<string>();

class ScriptedCmsEntryTargetReader implements CmsEntryTargetReader.Interface {
    public constructor(private decoratee: CmsEntryTargetReader.Interface) {}

    public async read(
        params: CmsEntryTargetReader.Params
    ): Promise<CmsEntryTargetReader.Target | null> {
        targetReads.push(params.targetRevisionId);
        if (throwingTargetRevisions.has(params.targetRevisionId)) {
            throw new Error("Target read failed.");
        }
        if (missingTargetRevisions.has(params.targetRevisionId)) {
            return null;
        }
        const target = await this.decoratee.read(params);
        if (target && mismatchedTargetRevisions.has(params.targetRevisionId)) {
            return { ...target, entry: { ...target.entry, entryId: "another-entry" } };
        }
        return target;
    }

    public async readMany(
        params: CmsEntryTargetReader.ManyParams
    ): Promise<CmsEntryTargetReader.Target[]> {
        targetReads.push(...params.targetRevisionIds);
        targetBatchReads.push([...params.targetRevisionIds]);
        if (params.targetRevisionIds.some(id => throwingTargetRevisions.has(id))) {
            throw new Error("Target read failed.");
        }
        const targetRevisionIds = params.targetRevisionIds.filter(id => {
            return !missingTargetRevisions.has(id);
        });
        const targets = await this.decoratee.readMany({ ...params, targetRevisionIds });
        return targets.map(target => {
            if (!mismatchedTargetRevisions.has(target.entry.id)) {
                return target;
            }
            return { ...target, entry: { ...target.entry, entryId: "another-entry" } };
        });
    }
}

export const scriptTargetReads = (container: Container) => {
    container.registerDecorator(
        CmsEntryTargetReader.createDecorator({
            decorator: ScriptedCmsEntryTargetReader,
            dependencies: []
        })
    );
};
