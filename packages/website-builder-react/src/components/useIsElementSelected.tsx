"use client";
import { useEffect } from "react";
import { useState } from "react";
import { autorun } from "mobx";
import { type DocumentElement } from "@webiny/website-builder-sdk";
import { useContentClient } from "./useContentClient.js";

/**
 * Whether this component's element, or an element inside it, is selected in the editor.
 * Use it to show content that is normally hidden, e.g. a dialog opens itself while it's selected,
 * or an accordion expands while one of its items is selected.
 * Always `false` outside the editor.
 */
export const useIsElementSelected = (element: Pick<DocumentElement, "id">): boolean => {
    const client = useContentClient();
    const [isSelected, setIsSelected] = useState(false);

    useEffect(() => {
        const editingSdk = client.getEditingSdk();
        if (!editingSdk) {
            return;
        }

        return autorun(() => {
            setIsSelected(editingSdk.isElementSelected(element.id));
        });
    }, [element.id, client]);

    return isSelected;
};
