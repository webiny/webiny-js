import React from "react";
import { useCallback } from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { AutoComplete } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";
import { WbPageFormPresenterFeature } from "~/admin/presentation/WbPageForm/feature.js";
import type { WbPageFormVm } from "~/admin/presentation/WbPageForm/abstractions.js";

const MISSING_TEXT = "This page no longer exists or you can't open it.";
const FAILED_TEXT = "The page could not be loaded.";
const EMPTY_TEXT = "No pages found.";
const LOADING_TEXT = "Loading…";

/** An admin-ui AutoComplete option; `item` is what `optionRenderer` gets. */
interface PageAutoCompleteOption {
    label: string;
    value: string;
    item?: WbPageOption;
}

interface PageTagsProps {
    page: WbPageOption;
    languageLabel: NodeDataFormProps["languageLabel"];
}

interface PageOptionProps {
    page: WbPageOption;
    languageLabel: NodeDataFormProps["languageLabel"];
}

/** "<path> · <language name>", the language left out when the page has none. */
const pageDescription = (
    page: WbPageOption,
    languageLabel: NodeDataFormProps["languageLabel"]
): string => {
    return page.language ? `${page.path} · ${languageLabel(page.language)}` : page.path;
};

/** "Draft" for a page without a published revision; the page's language when not the menu's. */
const PageTags = ({ page, languageLabel }: PageTagsProps) => {
    const mismatchedLanguage = page.languageMismatch ? languageLabel(page.language) : null;

    let draftTag: React.ReactNode = null;
    if (page.isDraft) {
        draftTag = <Tag content={"Draft"} variant={"neutral-muted"} />;
    }
    let languageTag: React.ReactNode = null;
    if (mismatchedLanguage) {
        languageTag = <Tag content={mismatchedLanguage} variant={"warning-light"} />;
    }

    return (
        <>
            {draftTag}
            {languageTag}
        </>
    );
};

const PageOption = ({ page, languageLabel }: PageOptionProps) => {
    return (
        <div className={"flex flex-col"}>
            <div className={"flex items-center gap-sm"}>
                <Text>{page.title}</Text>
                <PageTags page={page} languageLabel={languageLabel} />
            </div>
            <Text size={"sm"}>{pageDescription(page, languageLabel)}</Text>
        </div>
    );
};

const toOption = (page: WbPageOption): PageAutoCompleteOption => ({
    label: page.title,
    value: page.entryId,
    item: page
});

/**
 * The field's value: the stored id, shown as its own label while the read-back runs. The
 * AutoComplete takes the option's label again when the loading placeholder goes, so the title
 * replaces the id once the page is read.
 */
const shownValue = (vm: WbPageFormVm, entryId: string | null): string | undefined => {
    if (!entryId || vm.pickedState === "none") {
        return undefined;
    }
    return entryId;
};

/**
 * The searched pages, with the stored page first so the field shows it: the read-back page, or
 * the bare id when it cannot be read. Once the user searches, the stored page stays only when the
 * search returned it, so a failed or empty search shows its message instead of the stored page.
 */
const autoCompleteOptions = (
    vm: WbPageFormVm,
    entryId: string | null
): PageAutoCompleteOption[] => {
    const options = vm.options.map(toOption);
    const value = shownValue(vm, entryId);
    if (!value || vm.search !== "" || vm.options.some(page => page.entryId === value)) {
        return options;
    }
    const stored = vm.picked ? toOption(vm.picked) : { label: value, value };
    return [stored, ...options];
};

const storedEntryId = (data: Record<string, unknown>): string | null => {
    return typeof data.entryId === "string" && data.entryId !== "" ? data.entryId : null;
};

export const WbPageForm = createReactiveComponent((props: NodeDataFormProps) => {
    const { data, onChange, errors, readOnly, language, onTargetTitle, languageLabel } = props;
    const { presenter } = useFeature(WbPageFormPresenterFeature);
    const { vm } = presenter;
    const entryId = storedEntryId(data);

    useEffect(() => {
        presenter.init({ entryId, language, onTargetTitle });
    }, [presenter, entryId, language, onTargetTitle]);

    useEffect(() => {
        return () => presenter.dispose();
    }, [presenter]);

    const options = autoCompleteOptions(vm, entryId);

    const onValueChange = useCallback(
        (value: string) => {
            if (value === entryId) {
                return;
            }
            const page = options.find(option => option.value === value)?.item;
            if (!page) {
                onChange({});
                return;
            }
            onChange({ ...presenter.pick(page) });
        },
        [presenter, options, entryId, onChange]
    );

    const optionRenderer = useCallback(
        (page: WbPageOption) => <PageOption page={page} languageLabel={languageLabel} />,
        [languageLabel]
    );

    const onValueSearch = useCallback((text: string) => presenter.setSearch(text), [presenter]);

    const error = errors.entryId;
    const picked = vm.pickedState === "found" ? vm.picked : null;

    return (
        <div className={"flex flex-col gap-sm"}>
            <div data-node-field={"entryId"}>
                <AutoComplete
                    label={"Page"}
                    required={true}
                    disabled={readOnly}
                    value={shownValue(vm, entryId)}
                    options={options}
                    optionRenderer={optionRenderer}
                    onValueChange={onValueChange}
                    onValueSearch={onValueSearch}
                    shouldFilter={false}
                    loading={vm.searching}
                    placeholder={vm.pickedState === "loading" ? LOADING_TEXT : undefined}
                    emptyMessage={vm.searchError ?? EMPTY_TEXT}
                    description={
                        picked ? (
                            <span className={"flex items-center gap-sm"}>
                                {pageDescription(picked, languageLabel)}
                                <PageTags page={picked} languageLabel={languageLabel} />
                            </span>
                        ) : undefined
                    }
                    validation={error ? { isValid: false, message: error } : undefined}
                />
            </div>
            {vm.pickedState === "missing" ? (
                <Alert type={"warning"} variant={"subtle"} size={"sm"}>
                    {MISSING_TEXT}
                </Alert>
            ) : null}
            {vm.pickedState === "failed" ? (
                <Alert type={"danger"} variant={"subtle"} size={"sm"}>
                    {FAILED_TEXT}
                </Alert>
            ) : null}
        </div>
    );
});

WbPageForm.displayName = "WbPageForm";
