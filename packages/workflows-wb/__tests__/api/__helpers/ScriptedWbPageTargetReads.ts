import type { Container } from "@webiny/di";
import { WbPageTargetReader } from "~/api/features/target/WbPageTargetReader/index.js";

export const targetReads: string[] = [];

export const targetBatchReads: string[][] = [];

export const throwingTargetRevisions = new Set<string>();

export const nullTargetRevisions = new Set<string>();

export const mismatchedTargetRevisions = new Set<string>();

class ScriptedWbPageTargetReader implements WbPageTargetReader.Interface {
    public constructor(private decoratee: WbPageTargetReader.Interface) {}

    public async read(
        params: WbPageTargetReader.Params
    ): Promise<WbPageTargetReader.Target | null> {
        targetReads.push(params.targetRevisionId);
        if (throwingTargetRevisions.has(params.targetRevisionId)) {
            throw new Error("Target read failed.");
        }
        if (nullTargetRevisions.has(params.targetRevisionId)) {
            return null;
        }
        const target = await this.decoratee.read(params);
        if (target && mismatchedTargetRevisions.has(params.targetRevisionId)) {
            return { ...target, page: { ...target.page, entryId: "another-page" } };
        }
        return target;
    }

    public async readMany(
        params: WbPageTargetReader.ManyParams
    ): Promise<WbPageTargetReader.Target[]> {
        targetReads.push(...params.targetRevisionIds);
        targetBatchReads.push([...params.targetRevisionIds]);
        if (params.targetRevisionIds.some(id => throwingTargetRevisions.has(id))) {
            throw new Error("Target read failed.");
        }
        const targetRevisionIds = params.targetRevisionIds.filter(id => {
            return !nullTargetRevisions.has(id);
        });
        const targets = await this.decoratee.readMany({ ...params, targetRevisionIds });
        return targets.map(target => {
            if (!mismatchedTargetRevisions.has(target.page.id)) {
                return target;
            }
            return { ...target, page: { ...target.page, entryId: "another-page" } };
        });
    }
}

export const scriptTargetReads = (container: Container) => {
    container.registerDecorator(
        WbPageTargetReader.createDecorator({
            decorator: ScriptedWbPageTargetReader,
            dependencies: []
        })
    );
};
