import { useToast } from "@webiny/admin-ui";
import { detachCopyText } from "../../Lifecycle/detachCopyText.js";
import type { IMenuListPresenter } from "../abstractions.js";

export const useDetachCopy = (presenter: IMenuListPresenter) => {
    const toast = useToast();

    return (menuId: string): void => {
        presenter.openDetach(menuId, (title, languageLabel) => {
            const text = detachCopyText(title, languageLabel);
            toast.showSuccessToast({ title: text });
        });
    };
};
