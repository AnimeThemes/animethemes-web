import { type ReactNode, useState } from "react";
import styled from "styled-components";

import { Column } from "@/components/box/Flex";
import { FormTab } from "@/components/form/EditorLayout";
import type { TabDefinition } from "@/components/switcher/TabPanels";

const TabsLayout = styled.div`
    display: grid;
    grid-template-columns: 160px minmax(0, 1fr);
    align-items: start;
    gap: 24px;
    width: 100%;

    @media (max-width: 600px) {
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
    }
`;

interface VerticalTabPanelsProps<K extends string> {
    tabs: ReadonlyArray<TabDefinition<K>>;
    panels: Partial<Record<K, ReactNode>>;
    gap?: string;
}

export function VerticalTabPanels<K extends string>({ tabs, panels, gap = "16px" }: VerticalTabPanelsProps<K>) {
    const visibleTabs = tabs.filter(({ key }) => panels[key] !== undefined && panels[key] !== false);
    const [selected, setSelected] = useState<K | undefined>(visibleTabs[0]?.key);
    const activeTab = visibleTabs.some(({ key }) => key === selected) ? selected : visibleTabs[0]?.key;

    if (visibleTabs.length <= 1) {
        return <>{activeTab && panels[activeTab]}</>;
    }

    return (
        <TabsLayout>
            <Column role="tablist" aria-orientation="vertical" style={{ "--gap": "4px" }}>
                {visibleTabs.map(({ key, label }) => (
                    <FormTab
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === key}
                        $active={activeTab === key}
                        onClick={() => setSelected(key)}
                    >
                        {label}
                    </FormTab>
                ))}
            </Column>
            <Column role="tabpanel" style={{ "--gap": gap, minWidth: 0 }}>
                {activeTab && panels[activeTab]}
            </Column>
        </TabsLayout>
    );
}
