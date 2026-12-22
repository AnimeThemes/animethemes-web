import { type ReactNode, useRef, useState } from "react";
import styled from "styled-components";

import { faArrowLeft, faArrowRight } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { ReviewAssociationEditor } from "@/components/editor/ReviewAssociationEditor";
import { ReviewRecordEditor } from "@/components/editor/ReviewRecordEditor";
import { Icon } from "@/components/icon/Icon";
import { ReviewRecordGroup } from "@/components/layout/ReviewRecordGroup";
import { Text } from "@/components/text/Text";
import type { ReviewSaveProps } from "@/hooks/useReviewRecord";
import theme from "@/theme";
import type { ReviewBlock, ReviewProgress, ReviewSection, SubmissionReviewPlan } from "@/utils/submissionReview";

const StyledSectionNavigation = styled.nav`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
    gap: 8px;
`;

const StyledSectionButton = styled.button<{ $active: boolean }>`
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

const StyledSectionPanel = styled(Column)`
    --gap: 20px;

    &[hidden] {
        display: none;
    }
`;

export interface ExtraReviewSection {
    key: string;
    label: string;
    count: number;
    content: ReactNode;
}

interface ReviewContentEditorProps extends ReviewSaveProps {
    plan: SubmissionReviewPlan;
    progress?: ReviewProgress;
    extraSections?: Array<ExtraReviewSection>;
}

export function ReviewContentEditor({ plan, progress, extraSections = [], ...props }: ReviewContentEditorProps) {
    const sections = [
        ...plan.sections.map((section) => ({
            key: section.key,
            label: section.label,
            count: section.count,
            content: <ReviewSectionContent section={section} progress={progress} {...props} />,
        })),
        ...extraSections,
    ];
    const [activeKey, setActiveKey] = useState(sections[0]?.key);
    const [visitedKeys, setVisitedKeys] = useState(() => new Set([activeKey]));
    const navigation = useRef<HTMLElement>(null);

    const activeIndex = Math.max(
        0,
        sections.findIndex((section) => section.key === activeKey),
    );
    const previousSection = sections[activeIndex - 1];
    const nextSection = sections[activeIndex + 1];
    const rootUnsaved = !props.readOnly && props.submissionId === undefined && plan.root.publishedId === undefined;

    function selectSection(key: string) {
        setActiveKey(key);
        setVisitedKeys((previous) => new Set([...previous, key]));
    }

    function navigateTo(key: string) {
        selectSection(key);
        navigation.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }

    return (
        <Column style={{ "--gap": "20px" }}>
            <StyledSectionNavigation ref={navigation} aria-label="Review sections">
                {sections.map((section, index) => (
                    <StyledSectionButton
                        key={section.key}
                        type="button"
                        $active={index === activeIndex}
                        aria-current={index === activeIndex ? "step" : undefined}
                        onClick={() => selectSection(section.key)}
                    >
                        <Text weight="600">
                            {index + 1}. {section.label}
                        </Text>
                        <Text variant="small" color="text-muted">
                            {section.count} {section.count === 1 ? "record" : "records"}
                        </Text>
                    </StyledSectionButton>
                ))}
            </StyledSectionNavigation>
            {rootUnsaved && activeIndex !== 0 && (
                <Row $wrap style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                    <Text color="text-warning">Save the anime first to unlock the remaining records.</Text>
                    <Text as="button" type="button" link onClick={() => navigateTo(sections[0].key)}>
                        Go to anime
                    </Text>
                </Row>
            )}
            {sections.map(
                (section, index) =>
                    visitedKeys.has(section.key) && (
                        <StyledSectionPanel key={section.key} hidden={index !== activeIndex}>
                            {section.content}
                        </StyledSectionPanel>
                    ),
            )}
            <Row $wrap style={{ "--justify-content": "space-between", "--gap": "8px" }}>
                {previousSection ? (
                    <Button type="button" variant="silent" onClick={() => navigateTo(previousSection.key)}>
                        <Icon icon={faArrowLeft} /> {previousSection.label}
                    </Button>
                ) : (
                    <span />
                )}
                {nextSection && (
                    <Button type="button" variant="silent" onClick={() => navigateTo(nextSection.key)}>
                        {nextSection.label} <Icon icon={faArrowRight} />
                    </Button>
                )}
            </Row>
        </Column>
    );
}

interface ReviewSectionContentProps extends ReviewSaveProps {
    section: ReviewSection;
    progress?: ReviewProgress;
}

function ReviewSectionContent({ section, progress, ...props }: ReviewSectionContentProps) {
    const isAssociation = props.submissionId === undefined && (section.key === "series" || section.key === "studios");

    return section.groups.map((group) => (
        <Column key={group.label} style={{ "--gap": "12px" }}>
            {section.groups.length > 1 && <Text variant="h2">{group.label}</Text>}
            {group.blocks.map((block) =>
                isAssociation && group.label !== "Resources" ? (
                    <ReviewAssociationEditor key={block.key} block={block} progress={progress} {...props} />
                ) : (
                    <ReviewBlockEditor key={block.key} block={block} progress={progress} {...props} />
                ),
            )}
        </Column>
    ));
}

interface ReviewBlockEditorProps extends ReviewSaveProps {
    block: ReviewBlock;
    progress?: ReviewProgress;
}

function ReviewBlockEditor({ block, progress, ...props }: ReviewBlockEditorProps) {
    return (
        <ReviewRecordGroup>
            {block.title && (
                <Text block weight="bold" style={{ padding: "16px 20px" }}>
                    {block.title}
                </Text>
            )}
            {block.records.map((record) => (
                <ReviewRecordEditor key={record.key} record={record} saved={progress?.[record.key]} {...props} />
            ))}
        </ReviewRecordGroup>
    );
}
