import {
    NavigationNodeType,
    renderUrlTemplate,
    type NavigationNodeDataIssue,
    type NavigationNodeLanguageMapping
} from "@webiny/api-core/features/navigationMenus/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { CMS_MODEL_NOT_AUTHORIZED } from "~/api/domain/cmsErrorCodes.js";
import { cmsModelNodeDataSchema } from "~/api/domain/CmsModelNodeData.js";
import type { CmsModelNodeData } from "~/api/domain/CmsModelNodeData.js";
import { cmsModelFingerprint } from "~/api/domain/cmsModelFingerprint.js";
import { cmsModelUrlTemplateValues } from "~/api/domain/cmsUrlTemplateValues.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { cmsModelDefWatchId } from "~/api/domain/cmsWatchIds.js";
import { cmsUrlTemplateSchema } from "~/api/domain/cmsUrlTemplateSchema.js";
import { pickCmsUrlTemplate } from "~/api/domain/pickCmsUrlTemplate.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions.js";

interface ParsedNode {
    node: NavigationNodeType.Node;
    data?: CmsModelNodeData;
}

class CmsModelNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "cmsModel";
    public readonly label = "CMS model";
    public readonly group = "Headless CMS";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = cmsModelNodeDataSchema;
    public readonly overridableSettings = [
        { overrideKey: "modelUrlTemplate", settingKey: "cms.modelUrlTemplate" }
    ];

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface,
        private readonly listModels: ListModelsUseCase.Interface
    ) {}

    public titleRequired(): boolean {
        return false;
    }

    public allowsChildren(): boolean {
        return true;
    }

    public watchIds(node: NavigationNodeType.Node): string[] {
        // The builder does not validate before calling node types: corrupt data watches nothing.
        const parsed = cmsModelNodeDataSchema.safeParse(node.data);
        if (!parsed.success) {
            return [];
        }
        return [cmsModelDefWatchId(parsed.data.modelId)];
    }

    public async resolve(
        nodes: NavigationNodeType.Node[],
        context: NavigationNodeType.Context
    ): Promise<NavigationNodeType.Resolution[]> {
        const parsed: ParsedNode[] = nodes.map(node => {
            const result = cmsModelNodeDataSchema.safeParse(node.data);
            return { node, data: result.success ? result.data : undefined };
        });
        if (!parsed.some(item => item.data)) {
            return nodes.map(node => ({ nodeId: node.id, live: false }));
        }

        const modelsResult = await this.listNavigationModels.execute();
        if (modelsResult.isFail()) {
            throw modelsResult.error;
        }
        const modelsById = new Map(modelsResult.value.map(model => [model.modelId, model]));

        return parsed.map(({ node, data }) => {
            const model = data ? modelsById.get(data.modelId) : undefined;
            if (!data || !model) {
                return { nodeId: node.id, live: false };
            }

            const title = model.name;
            const template = pickCmsUrlTemplate(context.settings(node.id), "model", data.modelId);
            // Defence in depth: a stored template that fails the save-time schema gives no URL.
            if (!template || !cmsUrlTemplateSchema.safeParse(template).success) {
                return { nodeId: node.id, title, live: true };
            }
            const rendered = renderUrlTemplate(
                template,
                cmsModelUrlTemplateValues(data.modelId, context.language)
            );
            if (!rendered.url) {
                return { nodeId: node.id, title, live: true };
            }
            return { nodeId: node.id, title, url: rendered.url, live: true };
        });
    }

    public async fingerprint(nodes: NavigationNodeType.Node[]): Promise<Record<string, string>> {
        const modelIds: string[] = [];
        for (const node of nodes) {
            const parsed = cmsModelNodeDataSchema.safeParse(node.data);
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
        return cmsModelFingerprint(modelsResult.value, modelIds);
    }

    public async mapToLanguage(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeLanguageMapping[]> {
        return nodes.map(node => ({ nodeId: node.id, data: node.data }));
    }

    public async describe(): Promise<Record<string, unknown>> {
        // Runs with the caller identity: only models the caller can read are listed.
        const result = await this.listModels.execute({ includePrivate: false });
        if (result.isFail()) {
            throw result.error;
        }
        const models = result.value
            .filter(isNavigationModel)
            .map(model => ({ modelId: model.modelId, name: model.name }));
        return { models };
    }

    public async validate(nodes: NavigationNodeType.Node[]): Promise<NavigationNodeDataIssue[]> {
        // Runs with the caller identity: a model the caller cannot read cannot be used.
        const result = await this.listModels.execute({ includePrivate: false });
        let models: CmsModel[] = [];
        if (result.isFail()) {
            if (result.error.code !== CMS_MODEL_NOT_AUTHORIZED) {
                throw result.error;
            }
        } else {
            models = result.value.filter(isNavigationModel);
        }
        const modelIds = new Set(models.map(model => model.modelId));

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

    public convertFrom(node: NavigationNodeType.Node): Record<string, unknown> | null {
        const modelId = node.data.modelId;
        if (node.type !== "cmsEntryList" || typeof modelId !== "string") {
            return null;
        }
        return { modelId };
    }
}

export const CmsModelNodeType = NavigationNodeType.createImplementation({
    implementation: CmsModelNodeTypeImpl,
    dependencies: [ListNavigationModelsUseCase, ListModelsUseCase]
});
