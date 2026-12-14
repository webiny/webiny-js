import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { cn } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "~/presentation/createReactiveComponent.js";
import type { IFormVM } from "../abstractions.js";
import { LayoutTreeFeature } from "./feature.js";
import { LayoutTreeNode } from "./LayoutTreeNode.js";

interface FormLayoutTreeProps {
    form: IFormVM;
    className?: string;
}

/**
 * The fields of a form as a tree, nested the way the form nests them. Clicking a node scrolls the
 * form to that field, opening any tab and collapsed container on the way. Fields that fail
 * validation show their message under the label, and every container above them is marked.
 *
 * The state lives in `LayoutTreePresenter`. A search box elsewhere filters the tree by calling
 * its `setQuery()`.
 */
export const FormLayoutTree = createReactiveComponent(
    ({ form, className }: FormLayoutTreeProps) => {
        const { presenter } = useFeature(LayoutTreeFeature);
        const { vm } = presenter;

        useEffect(() => {
            presenter.setForm(form);
        }, [form]);

        useEffect(() => {
            return () => presenter.dispose();
        }, []);

        if (vm.emptyMessage) {
            return (
                <Text
                    as={"div"}
                    size={"sm"}
                    className={cn("px-sm py-xs text-neutral-strong", className)}
                >
                    {vm.emptyMessage}
                </Text>
            );
        }

        return (
            <ul role={"tree"} className={cn("flex flex-col", className)}>
                {vm.items.map(item => (
                    <LayoutTreeNode
                        key={item.id}
                        item={item}
                        depth={0}
                        onToggle={id => presenter.toggle(id)}
                        onSelect={id => presenter.select(id)}
                    />
                ))}
            </ul>
        );
    }
);
