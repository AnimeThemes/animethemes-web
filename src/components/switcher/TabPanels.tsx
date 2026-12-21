import { type ReactNode, useId, useState } from "react";
import styled from "styled-components";

import { Column } from "@/components/box/Flex";
import { Switcher, SwitcherOption } from "@/components/switcher/Switcher";

const TabBar = styled.div`
    overflow-x: auto;
    padding: 4px;
    margin: -4px;
`;

export interface TabDefinition<K extends string> {
    key: K;
    label: string;
}

interface TabPanelsProps<K extends string> {
    tabs: ReadonlyArray<TabDefinition<K>>;
    panels: Partial<Record<K, ReactNode>>;
    defaultTab?: K;
    gap?: string;
}

export function TabPanels<K extends string>({ tabs, panels, defaultTab, gap = "16px" }: TabPanelsProps<K>) {
    const id = useId();
    const visibleTabs = tabs.filter(({ key }) => panels[key] !== undefined && panels[key] !== false);
    const [selected, setSelected] = useState<K>(defaultTab ?? visibleTabs[0]?.key);
    const activeTab = visibleTabs.some(({ key }) => key === selected) ? selected : visibleTabs[0]?.key;

    if (visibleTabs.length <= 1) {
        return <>{activeTab && panels[activeTab]}</>;
    }

    return (
        <Column style={{ "--gap": gap }}>
            <TabBar>
                <Switcher selectedItem={activeTab} onChange={setSelected} role="tablist">
                    {visibleTabs.map(({ key, label }, index) => (
                        <SwitcherOption
                            key={key}
                            value={key}
                            role="tab"
                            id={`${id}-${key}-tab`}
                            aria-controls={`${id}-${key}-panel`}
                            aria-selected={activeTab === key}
                            tabIndex={activeTab === key ? 0 : -1}
                            onKeyDown={(event) => {
                                let next: number;

                                switch (event.key) {
                                    case "ArrowLeft":
                                        next = (index + visibleTabs.length - 1) % visibleTabs.length;
                                        break;
                                    case "ArrowRight":
                                        next = (index + 1) % visibleTabs.length;
                                        break;
                                    case "Home":
                                        next = 0;
                                        break;
                                    case "End":
                                        next = visibleTabs.length - 1;
                                        break;
                                    default:
                                        return;
                                }

                                event.preventDefault();
                                setSelected(visibleTabs[next].key);
                                event.currentTarget.parentElement
                                    ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                                    [next]?.focus();
                            }}
                        >
                            {label}
                        </SwitcherOption>
                    ))}
                </Switcher>
            </TabBar>
            {visibleTabs.map(({ key }) => (
                <div
                    key={key}
                    role="tabpanel"
                    id={`${id}-${key}-panel`}
                    aria-labelledby={`${id}-${key}-tab`}
                    hidden={activeTab !== key}
                >
                    {activeTab === key && <Column style={{ "--gap": gap }}>{panels[key]}</Column>}
                </div>
            ))}
        </Column>
    );
}
