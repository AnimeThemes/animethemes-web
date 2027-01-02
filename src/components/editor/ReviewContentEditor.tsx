import { type ReactNode, useRef, useState } from "react";
import styled from "styled-components";

import { faArrowLeft, faArrowRight } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { ReviewAssociationEditor } from "@/components/editor/ReviewAssociationEditor";
import { ReviewPanelButton, ReviewRecordEditor } from "@/components/editor/ReviewRecordEditor";
import { Icon } from "@/components/icon/Icon";
import { ReviewRecordGroup } from "@/components/layout/ReviewRecordGroup";
import { ReviewSectionNavigation, ReviewSections } from "@/components/switcher/ReviewSectionNavigation";
import { Text } from "@/components/text/Text";
import type { ReviewSaveProps } from "@/hooks/useReviewRecord";
import type { ReviewBlock, ReviewRecord, ReviewSection, SubmissionReviewPlan } from "@/utils/submissionReview";

const StyledSectionPanel = styled(Column)`
    --gap: 20px;

    &[hidden] {
        display: none;
    }
`;

const StyledThemeReview = styled(ReviewRecordGroup)`
    > nav {
        padding: 16px 20px;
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
    extraSections?: Array<ExtraReviewSection>;
}

export function ReviewContentEditor({ plan, extraSections = [], ...props }: ReviewContentEditorProps) {
    const sections = [
        ...plan.sections.map((section) => ({
            key: section.key,
            label: section.label,
            count: section.count,
            content: <ReviewSectionContent section={section} {...props} />,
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
            <ReviewSectionNavigation
                ref={navigation}
                label="Review sections"
                sections={sections}
                activeKey={sections[activeIndex]?.key}
                onSelect={selectSection}
            />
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
}

function ReviewSectionContent({ section, ...props }: ReviewSectionContentProps) {
    const isAssociation = props.submissionId === undefined && (section.key === "series" || section.key === "studios");

    return section.groups.map((group) => (
        <Column key={group.label} style={{ "--gap": "12px" }}>
            {section.groups.length > 1 && <Text variant="h2">{group.label}</Text>}
            {group.blocks.map((block) =>
                isAssociation &&
                block.records.some((record) => record.kind === "animeSeries" || record.kind === "animeStudio") ? (
                    <ReviewAssociationEditor key={block.key} block={block} {...props} />
                ) : (
                    <ReviewBlockEditor key={block.key} block={block} {...props} />
                ),
            )}
        </Column>
    ));
}

interface ReviewBlockEditorProps extends ReviewSaveProps {
    block: ReviewBlock;
}

function ReviewBlockEditor({ block, ...props }: ReviewBlockEditorProps) {
    const theme = block.records.find((record) => record.kind === "theme");

    if (theme) {
        return <ReviewThemeEditor block={block} theme={theme} {...props} />;
    }

    return (
        <ReviewRecordGroup>
            {block.title && (
                <Text block weight="bold" style={{ padding: "16px 20px" }}>
                    {block.title}
                </Text>
            )}
            {block.records.map((record) => (
                <ReviewRecordEditor key={record.key} record={record} {...props} />
            ))}
            {block.panels?.map((panel) => (
                <Column key={panel.key} style={{ padding: "16px 20px" }}>
                    <ReviewPanelButton panel={panel} {...props} />
                </Column>
            ))}
        </ReviewRecordGroup>
    );
}

function ReviewThemeEditor({ block, theme, ...props }: ReviewBlockEditorProps & { theme: ReviewRecord }) {
    const entries = block.records.filter(({ kind }) => kind === "entry" || kind === "resource");
    const staff = block.records.filter(({ kind }) => kind === "themeStaff");
    const general = block.records.filter((record) => !entries.includes(record) && !staff.includes(record));
    const tabs = [
        { key: "general", label: "General", records: general },
        { key: "entries", label: "Entries", records: entries },
        { key: "staff", label: "Staff", records: staff },
    ];

    const sections = tabs
        .filter(({ records }) => records.length > 0)
        .map(({ key, label, records }) => ({
            key,
            label,
            count: records.length,
            content: (
                <ReviewRecordGroup as="div" style={{ border: 0 }}>
                    {records.map((record) => (
                        <ReviewRecordEditor key={record.key} record={record} showTitle={record !== theme} {...props} />
                    ))}
                </ReviewRecordGroup>
            ),
        }));

    return (
        <StyledThemeReview>
            <Text block weight="bold" style={{ padding: "16px 20px" }}>
                {theme.title}
            </Text>
            <ReviewSections sections={sections} label={`${theme.title} review sections`} />
        </StyledThemeReview>
    );
}
