import type { BaseError } from "@webiny/feature/admin";
import type { LayoutInUseErrorData } from "~/domain/Layout/errors.js";

const pagesLabel = (count: number) => (count === 1 ? "1 page" : `${count} pages`);

/**
 * The CMS models that render their entries in a layout, e.g. `the "Article" model`.
 */
export const getLayoutModelsLabel = (models: Array<{ name: string }>) => {
    const names = models.map(model => `"${model.name}"`).join(", ");
    return models.length === 1 ? `the ${names} model` : `the ${names} models`;
};

const getModelsMessage = (models: Array<{ name: string }>) => {
    const label = getLayoutModelsLabel(models);
    const subject = models.length === 1 ? "Its" : "Their";
    return `This layout is in use by ${label}. ${subject} "layout" setting in code names this layout's slug: change it there first.`;
};

/**
 * Why a layout can't be unpublished or deleted while it's in use, e.g. "This layout is in use by 3 pages."
 */
export const getLayoutInUseMessage = (data: Partial<LayoutInUseErrorData> | null | undefined) => {
    const pages = Number(data?.pages ?? 0);
    const isDefault = Boolean(data?.isDefault);
    const models = Array.isArray(data?.models) ? data.models : [];

    // Models are named first: their code has to change before anything else helps.
    if (models.length > 0) {
        const others: string[] = [];
        if (isDefault) {
            others.push("it is the default layout");
        }
        if (pages > 0) {
            others.push(pages === 1 ? "1 page uses it" : `${pages} pages use it`);
        }
        const message = getModelsMessage(models);
        return others.length > 0 ? `${message} Also, ${others.join(" and ")}.` : message;
    }

    if (pages > 0 && isDefault) {
        return `This layout is the default layout, and is in use by ${pagesLabel(pages)}.`;
    }
    if (isDefault) {
        return "This layout is the default layout. Pick another default layout first.";
    }
    if (pages > 0) {
        return `This layout is in use by ${pagesLabel(pages)}. Pick another layout in their settings first.`;
    }
    return "This layout is in use.";
};

/**
 * The message to show for a failed layout operation: an in-use error gets a clear explanation.
 */
export const getLayoutErrorMessage = (error: BaseError<any>) => {
    if (error.is("WebsiteBuilder/Layout/InUse")) {
        return getLayoutInUseMessage(error.data as Partial<LayoutInUseErrorData> | undefined);
    }
    return error.message;
};
