import { createAbstraction } from "webiny/api";
import type { PublishIssue } from "../../../shared/errors.js";

/** The part of a page the validators look at. */
export interface PublishValidatorPage {
    id: string;
    properties?: { title?: string };
}

export interface IPublishValidator {
    /** Every reason the page can't be published; empty when it can. */
    validate(page: PublishValidatorPage): PublishIssue[];
}

/**
 * The page publish rules, shared by the publish event handler and the schedule decorator so a page
 * is judged the same way whether it's published now or scheduled for later.
 */
export const PublishValidator = createAbstraction<IPublishValidator>(
    "PublishValidation/PublishValidator"
);

export namespace PublishValidator {
    export type Interface = IPublishValidator;
    export type Page = PublishValidatorPage;
}
