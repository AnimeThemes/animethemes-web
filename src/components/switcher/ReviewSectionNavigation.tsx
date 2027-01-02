import { type ReactNode, type Ref, useState } from "react";
import styled from "styled-components";

import { Text } from "@/components/text/Text";
import theme from "@/theme";

const StyledNavigation = styled.nav`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
    gap: 8px;
`;

const StyledButton = styled.button<{ $active: boolean }>`
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 4px;
    padding: 12px;
    border: 1px solid
        ${({ $active }) =>
            $active ? theme.colors["text-primary"] : `color-mix(in srgb, ${theme.colors.text} 15%, transparent)`};
    border-radius: 6px;
    background: ${({ $active }) => ($active ? theme.colors["solid-on-card"] : "transparent")};
    color: ${theme.colors.text};
    text-align: left;
    cursor: pointer;

    &:hover {
        border-color: ${theme.colors["text-primary"]};
    }
`;

interface ReviewSectionTab {
    key: string;
    label: string;
    count: number;
}

interface ReviewSectionNavigationProps {
    sections: ReadonlyArray<ReviewSectionTab>;
    activeKey: string;
    onSelect: (key: string) => void;
    label: string;
    ref?: Ref<HTMLElement>;
}

export function ReviewSections({
    sections,
    label,
}: {
    sections: ReadonlyArray<ReviewSectionTab & { content: ReactNode }>;
    label: string;
}) {
    const [selected, setSelected] = useState(sections[0]?.key);
    const activeKey = sections.find(({ key }) => key === selected)?.key ?? sections[0]?.key;

    return (
        <>
            <ReviewSectionNavigation sections={sections} activeKey={activeKey} onSelect={setSelected} label={label} />
            {sections.map(({ key, content }) => (
                <div key={key} hidden={key !== activeKey}>
                    {content}
                </div>
            ))}
        </>
    );
}

export function ReviewSectionNavigation({ sections, activeKey, onSelect, label, ref }: ReviewSectionNavigationProps) {
    return (
        <StyledNavigation ref={ref} aria-label={label}>
            {sections.map((section, index) => (
                <StyledButton
                    key={section.key}
                    type="button"
                    $active={section.key === activeKey}
                    aria-current={section.key === activeKey ? "step" : undefined}
                    onClick={() => onSelect(section.key)}
                >
                    <Text weight="600">
                        {index + 1}. {section.label}
                    </Text>
                    <Text variant="small" color="text-muted">
                        {section.count} {section.count === 1 ? "record" : "records"}
                    </Text>
                </StyledButton>
            ))}
        </StyledNavigation>
    );
}
