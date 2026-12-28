import { NavigationNodeType } from "@webiny/navigation-menus/api/contracts/index.js";
import { UrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationNodeDataIssue } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationNodeLanguageMapping } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import { CmsWatchIds } from "~/api/domain/CmsWatchIds.js";
import { cmsEntryNodeDataSchema } from "~/api/domain/CmsEntryNodeData.js";
import type { CmsEntryNodeData } from "~/api/domain/CmsEntryNodeData.js";
import { CmsEntryTitle } from "~/api/domain/CmsEntryTitle.js";
import { CmsUrlTemplateValues } from "~/api/domain/CmsUrlTemplateValues.js";
import { CmsModelFingerprint } from "~/api/domain/CmsModelFingerprint.js";
import { CmsUrlTemplateSchema } from "~/api/domain/CmsUrlTemplateSchema.js";
import { CmsUrlTemplatePicker } from "~/api/domain/CmsUrlTemplatePicker.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions/index.js";
import type { CmsEntriesByIdsRequest } from "~/api/features/ListPublishedCmsEntriesByIds/abstractions/index.js";
import { ListPublishedCmsEntriesByIdsUseCase } from "~/api/features/ListPublishedCmsEntriesByIds/abstractions/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";

interface ParsedNode {
    node: NavigationNodeType.Node;
    data?: CmsEntryNodeData;
}

class CmsEntryNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "cmsEntry";
    public readonly label = "CMS entry";
    public readonly group = "CMS";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = cmsEntryNodeDataSchema;
    public readonly overridableSettings = [
        { overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }
    ];

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface,
        private readonly listPublishedEntries: ListPublishedCmsEntriesByIdsUseCase.Interface
    ) {}

    public titleRequired(): boolean {
        return false;
    }

    public allowsChildren(): boolean {
        return true;
    }

    public watchIds(node: NavigationNodeType.Node): string[] {
        // The builder does not validate before calling node types: corrupt data watches nothing.
        const parsed = cmsEntryNodeDataSchema.safeParse(node.data);
        if (!parsed.success) {
            return [];
        }
        return [CmsWatchIds.entry(parsed.data.entryId), CmsWatchIds.modelDef(parsed.data.modelId)];
    }

    public async resolve(
        nodes: NavigationNodeType.Node[],
        context: NavigationNodeType.Context
    ): Promise<NavigationNodeType.Resolution[]> {
        const parsed: ParsedNode[] = nodes.map(node => {
            const result = cmsEntryNodeDataSchema.safeParse(node.data);
            return { node, data: result.success ? result.data : undefined };
        });
        if (!parsed.some(item => item.data)) {
            return nodes.map(node => ({ nodeId: node.id, live: false }));
        }

        const modelsResult = await this.listNavigationModels.execute();
        if (modelsResult.isFail()) {
            throw modelsResult.error;
        }
        const modelsByIdEntries = modelsResult.value.map((model): [string, CmsModel] => [
            model.modelId,
            model
        ]);
        const modelsById = new Map(modelsByIdEntries);

        const idsByModel = new Map<string, Set<string>>();
        for (const { data } of parsed) {
            if (!data || !modelsById.has(data.modelId)) {
                continue;
            }
            const ids = idsByModel.get(data.modelId) ?? new Set<string>();
            ids.add(data.entryId);
            idsByModel.set(data.modelId, ids);
        }
        const requests: CmsEntriesByIdsRequest[] = [];
        for (const [modelId, ids] of idsByModel) {
            const model = modelsById.get(modelId);
            if (model) {
                requests.push({ model, entryIds: [...ids] });
            }
        }

        const entriesResult = await this.listPublishedEntries.execute(requests);
        if (entriesResult.isFail()) {
            throw entriesResult.error;
        }
        const entryPairs: [string, NavigationCmsEntry][] = entriesResult.value.map(entry => [
            `${entry.modelId}#${entry.entryId}`,
            entry
        ]);
        const entries = new Map(entryPairs);

        return parsed.map(({ node, data }) => {
            const model = data ? modelsById.get(data.modelId) : undefined;
            const entry = data ? entries.get(`${data.modelId}#${data.entryId}`) : undefined;
            if (!data || !model || !entry) {
                return { nodeId: node.id, live: false };
            }

            const title = CmsEntryTitle.from(model, entry).toString();
            const template = CmsUrlTemplatePicker.pick(
                context.settings(node.id),
                "entry",
                data.modelId
            );
            // Defence in depth: a stored template that fails the save-time schema gives no URL.
            if (!template || !CmsUrlTemplateSchema.schema.safeParse(template).success) {
                return { nodeId: node.id, title, live: true };
            }
            const values = CmsUrlTemplateValues.forEntry(model, entry, context.language);
            const rendered = UrlTemplate.render(template, values);
            if (!rendered.url) {
                return { nodeId: node.id, title, live: true };
            }
            return { nodeId: node.id, title, url: rendered.url, live: true };
        });
    }

    public async fingerprint(nodes: NavigationNodeType.Node[]): Promise<Record<string, string>> {
        const modelIds: string[] = [];
        for (const node of nodes) {
            const parsed = cmsEntryNodeDataSchema.safeParse(node.data);
            if (parsed.success) {
                modelIds.push(parsed.data.modelId);
            }
        }
        if (modelIds.length === 0) {
            return {};
        }
        const modelsResult = await this.listNavigationModels.execute();
        if (modelsResult.isFail()) {
            throw modelsResult.error;
        }
        return CmsModelFingerprint.from(modelsResult.value, modelIds).toRecord();
    }

    public async mapToLanguage(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeLanguageMapping[]> {
        return nodes.map(node => ({ nodeId: node.id, data: node.data }));
    }

    public async validate(nodes: NavigationNodeType.Node[]): Promise<NavigationNodeDataIssue[]> {
        /*
         * No caller-identity checks: only the model eligibility is verified. Missing or
         * unpublished entries drop out of the built menu by themselves.
         */
        const modelsResult = await this.listNavigationModels.execute();
        if (modelsResult.isFail()) {
            throw modelsResult.error;
        }
        const modelIdsList = modelsResult.value.map(model => model.modelId);
        const modelIds = new Set(modelIdsList);

        return nodes.flatMap(node => {
            const modelId = node.data.modelId;
            if (typeof modelId === "string" && modelIds.has(modelId)) {
                return [];
            }
            return [
                { nodeId: node.id, path: "data.modelId", message: "This model cannot be used." }
            ];
        });
    }
}

export const CmsEntryNodeType = NavigationNodeType.createImplementation({
    implementation: CmsEntryNodeTypeImpl,
    dependencies: [ListNavigationModelsUseCase, ListPublishedCmsEntriesByIdsUseCase]
});
