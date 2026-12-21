import { type KeyboardEvent, type ReactNode, useId, useState } from "react";
import styled from "styled-components";

import { Column } from "@/components/box/Flex";
import { FormTab } from "@/components/layout/EditorLayout";
import { Switcher, SwitcherOption } from "@/components/switcher/Switcher";

const StyledTabBar = styled.div`
    overflow-x: auto;
    padding: 4px;
    margin: -4px;
`;

const StyledVerticalLayout = styled.div`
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

export interface TabDefinition<K extends string> {
    key: K;
    label: string;
}

interface TabPanelsProps<K extends string> {
    tabs: ReadonlyArray<TabDefinition<K>>;
    panels: Partial<Record<K, ReactNode>>;
    vertical?: boolean;
    gap?: string;
}

export function TabPanels<K extends string>({ tabs, panels, vertical = false, gap = "16px" }: TabPanelsProps<K>) {
    const id = useId();
    const visibleTabs = tabs.filter(({ key }) => panels[key] !== undefined && panels[key] !== false);
    const [selected, setSelected] = useState<K | undefined>(visibleTabs[0]?.key);
    const activeTab = visibleTabs.some(({ key }) => key === selected) ? selected : visibleTabs[0]?.key;

    if (visibleTabs.length <= 1) {
        return <>{activeTab && panels[activeTab]}</>;
    }

    function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        const keys: Record<string, number> = {
            ArrowLeft: index - 1,
            ArrowUp: index - 1,
            ArrowRight: index + 1,
            ArrowDown: index + 1,
            Home: 0,
            End: visibleTabs.length - 1,
        };

        if (!(event.key in keys)) {
            return;
        }

        const next = (keys[event.key] + visibleTabs.length) % visibleTabs.length;

        event.preventDefault();
        setSelected(visibleTabs[next].key);
        event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
    }

    const tabProps = (key: K, index: number) => ({
        role: "tab",
        id: `${id}-${key}-tab`,
        "aria-controls": `${id}-${key}-panel`,
        "aria-selected": activeTab === key,
        tabIndex: activeTab === key ? 0 : -1,
        onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => handleKeyDown(event, index),
    });

    const panel = activeTab && (
        <Column
            role="tabpanel"
            id={`${id}-${activeTab}-panel`}
            aria-labelledby={`${id}-${activeTab}-tab`}
            style={{ "--gap": gap, minWidth: 0 }}
        >
            {panels[activeTab]}
        </Column>
    );

    if (vertical) {
        return (
            <StyledVerticalLayout>
                <Column role="tablist" aria-orientation="vertical" style={{ "--gap": "4px" }}>
                    {visibleTabs.map(({ key, label }, index) => (
                        <FormTab
                            key={key}
                            type="button"
                            $active={activeTab === key}
                            onClick={() => setSelected(key)}
                            {...tabProps(key, index)}
                        >
                            {label}
                        </FormTab>
                    ))}
                </Column>
                {panel}
            </StyledVerticalLayout>
        );
    }

    return (
        <Column style={{ "--gap": gap }}>
            <StyledTabBar>
                <Switcher selectedItem={activeTab ?? null} onChange={(key) => setSelected(key as K)} role="tablist">
                    {visibleTabs.map(({ key, label }, index) => (
                        <SwitcherOption key={key} value={key} {...tabProps(key, index)}>
                            {label}
                        </SwitcherOption>
                    ))}
                </Switcher>
            </StyledTabBar>
            {panel}
        </Column>
    );
}
