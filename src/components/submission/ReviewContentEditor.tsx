import { type ReactNode, useRef, useState } from "react";
import styled from "styled-components";

import { faArrowLeft, faArrowRight } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Icon } from "@/components/icon/Icon";
import { Repeater } from "@/components/repeater/Repeater";
import { ReviewAssociationRepeater } from "@/components/repeater/ReviewAssociationRepeater";
import { ReviewRecordEditor, ReviewRecordGroup } from "@/components/submission/ReviewRecordEditor";
import { Text } from "@/components/text/Text";
import type { ReviewSaveProps } from "@/hooks/useReviewRecord";
import theme from "@/theme";
import {
    getAssociationItems,
    getReviewStages,
    type ReviewBlock,
    type ReviewRecord,
    type ReviewStage,
} from "@/utils/reviewStages";
import type { ReviewNode, ReviewProgress } from "@/utils/reviewTree";

const StageNavigation = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
    gap: 8px;
`;

const StageButton = styled.button<{ $active: boolean }>`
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

const StagePanel = styled(Column)`
    --gap: 20px;

    &[hidden] {
        display: none;
    }
`;

export interface ExtraReviewStage {
    key: string;
    label: string;
    count: number;
    content: ReactNode;
}

interface ReviewContentEditorProps extends ReviewSaveProps {
    node: ReviewNode;
    progress?: ReviewProgress;
    extraStages?: Array<ExtraReviewStage>;
}

export function ReviewContentEditor({ node, progress, extraStages = [], ...props }: ReviewContentEditorProps) {
    const [activeKey, setActiveKey] = useState("anime");
    const [visitedKeys, setVisitedKeys] = useState(() => new Set(["anime"]));
    const navigation = useRef<HTMLDivElement>(null);

    const stages = getReviewStages(node);
    const navigationStages = [
        ...stages.map(({ key, label, count }) => ({ key, label, count })),
        ...extraStages.map(({ key, label, count }) => ({ key, label, count })),
    ];
    const activeIndex = Math.max(
        0,
        navigationStages.findIndex((stage) => stage.key === activeKey),
    );
    const previousStage = navigationStages[activeIndex - 1];
    const nextStage = navigationStages[activeIndex + 1];
    const animeUnsaved = !props.readOnly && node.publishedId === undefined;

    function selectStage(key: string) {
        setActiveKey(key);
        setVisitedKeys((previous) => (previous.has(key) ? previous : new Set([...previous, key])));
    }

    function navigateTo(key: string) {
        selectStage(key);
        navigation.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }

    return (
        <Column style={{ "--gap": "20px" }}>
            <StageNavigation ref={navigation} role="group" aria-label="Review sections">
                {navigationStages.map((stage, index) => (
                    <StageButton
                        key={stage.key}
                        type="button"
                        $active={index === activeIndex}
                        aria-current={index === activeIndex ? "step" : undefined}
                        onClick={() => selectStage(stage.key)}
                    >
                        <Text weight="600">
                            {index + 1}. {stage.label}
                        </Text>
                        <Text variant="small" color="text-muted">
                            {stage.count} {stage.count === 1 ? "record" : "records"}
                        </Text>
                    </StageButton>
                ))}
            </StageNavigation>
            {animeUnsaved && activeIndex !== 0 && (
                <Row $wrap style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                    <Text color="text-warning">Save the anime first to unlock the remaining records.</Text>
                    <Text as="button" type="button" link onClick={() => navigateTo("anime")}>
                        Go to anime
                    </Text>
                </Row>
            )}
            {stages.map(
                (stage, index) =>
                    (visitedKeys.has(stage.key) || index === activeIndex) && (
                        <StagePanel key={stage.key} hidden={index !== activeIndex}>
                            {stage.key === "series" || stage.key === "studios" ? (
                                <AssociationStage
                                    stage={stage}
                                    kind={stage.key === "series" ? "series" : "studio"}
                                    progress={progress}
                                    {...props}
                                />
                            ) : (
                                <GroupedStage stage={stage} progress={progress} {...props} />
                            )}
                        </StagePanel>
                    ),
            )}
            {extraStages.map(
                (stage, index) =>
                    (visitedKeys.has(stage.key) || stages.length + index === activeIndex) && (
                        <StagePanel key={stage.key} hidden={stages.length + index !== activeIndex}>
                            {stage.content}
                        </StagePanel>
                    ),
            )}
            <Row $wrap style={{ "--justify-content": "space-between", "--gap": "8px" }}>
                {previousStage ? (
                    <Button type="button" variant="silent" onClick={() => navigateTo(previousStage.key)}>
                        <Icon icon={faArrowLeft} /> {previousStage.label}
                    </Button>
                ) : (
                    <span />
                )}
                {nextStage && (
                    <Button type="button" variant="silent" onClick={() => navigateTo(nextStage.key)}>
                        {nextStage.label} <Icon icon={faArrowRight} />
                    </Button>
                )}
            </Row>
        </Column>
    );
}

interface StageProps extends ReviewSaveProps {
    stage: ReviewStage;
    progress?: ReviewProgress;
}

function getParentLabel({ node, parent }: ReviewRecord, block?: ReviewBlock) {
    if (parent?.kind === "anime") return undefined;
    if ((node.kind === "entry" || node.kind === "themeStaff") && (block?.title || parent?.kind === "theme")) {
        return undefined;
    }
    return parent?.title;
}

function GroupedStage({ stage, progress, ...props }: StageProps) {
    return (
        <>
            {stage.groups.map((group) => (
                <Column key={group.label} style={{ "--gap": "8px" }}>
                    {stage.groups.length > 1 && <Text variant="h2">{group.label}</Text>}
                    <Repeater
                        value={group.blocks}
                        onChange={() => {}}
                        getKey={(block) => block.key}
                        canRemove={() => false}
                        renderItem={(block) => (
                            <ReviewRecordGroup>
                                {block.title && (
                                    <Text block weight="bold" style={{ padding: "16px 20px" }}>
                                        {block.title}
                                    </Text>
                                )}
                                {block.records.map((record) => (
                                    <ReviewRecordEditor
                                        key={record.node.key}
                                        node={record.node}
                                        parent={getParentLabel(record, block)}
                                        saved={progress?.[record.node.key]}
                                        {...props}
                                    />
                                ))}
                            </ReviewRecordGroup>
                        )}
                    />
                </Column>
            ))}
        </>
    );
}

function AssociationStage({ stage, kind, progress, ...props }: StageProps & { kind: "series" | "studio" }) {
    const { items, unattachedResources } = getAssociationItems(stage, kind);

    return (
        <>
            <ReviewAssociationRepeater kind={kind} items={items} progress={progress} {...props} />
            {unattachedResources.length > 0 && (
                <Column style={{ "--gap": "8px" }}>
                    <Text variant="h2">Resources</Text>
                    {unattachedResources.map((record) => (
                        <ReviewRecordGroup key={record.node.key}>
                            <ReviewRecordEditor
                                node={record.node}
                                parent={record.node.metadataOwnerLabel ?? getParentLabel(record)}
                                saved={progress?.[record.node.key]}
                                {...props}
                            />
                        </ReviewRecordGroup>
                    ))}
                </Column>
            )}
        </>
    );
}
