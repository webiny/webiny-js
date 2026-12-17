import React from "react";
import { Tabs } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { LayoutNodeRenderer } from "@webiny/app-admin";
import type { TabsNodeRendererProps } from "@webiny/app-admin";
import { PEOPLE_TAB } from "~/admin/editor/presentation/stepForm/peopleTabs.js";
import { StepDrawerPresenterFeature } from "./feature.js";
import { RuleIssues } from "./RuleIssues.js";
import { StepDrawerLayout } from "./StepDrawerLayout.js";
import { StepDrawerTabLabel } from "./StepDrawerTabLabel.js";

export const StepDrawerTabsRenderer = createReactiveComponent(function StepDrawerTabsRenderer({
    node
}: TabsNodeRendererProps) {
    const { presenter } = useFeature(StepDrawerPresenterFeature);
    const { ruleErrors, ruleIssues } = presenter.vm;
    const ruleErrorCount = RuleIssues.of(ruleIssues, ruleErrors).countErrors();
    const countTabErrors = (tab: TabsNodeRendererProps["node"]["tabs"][number]): number => {
        let count = StepDrawerLayout.countErrors(tab.layout);
        if (tab.id === PEOPLE_TAB.assignment) {
            count += ruleErrorCount;
        }
        return count;
    };

    return (
        <Tabs
            value={node.activeTabId}
            onValueChange={id => node.setActiveTab(id)}
            tabs={node.tabs.map(tab => (
                <Tabs.Tab
                    key={tab.id}
                    value={tab.id}
                    trigger={
                        <StepDrawerTabLabel label={tab.label} errorCount={countTabErrors(tab)} />
                    }
                    disabled={tab.disabled}
                    content={
                        <div className={"flex flex-col gap-4 mt-md"}>
                            {tab.layout.map((childNode, index) => (
                                <LayoutNodeRenderer key={index} node={childNode} />
                            ))}
                        </div>
                    }
                />
            ))}
        />
    );
});
