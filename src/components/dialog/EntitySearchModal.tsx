import { type ReactNode, useRef, useState } from "react";
import styled from "styled-components";

import { Column } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { EntityModal } from "@/components/dialog/EntityModal";
import { Input } from "@/components/form";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { getErrorMessage } from "@/utils/errorHandling";

const StyledSearchForm = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
`;

const StyledSearchField = styled.div`
    flex: 1;
    min-width: 0;
`;

const StyledResults = styled.div<{ $columns: number }>`
    display: grid;
    grid-template-columns: repeat(${({ $columns }) => $columns}, minmax(0, 1fr));
    gap: 12px;
    max-height: 50vh;
    overflow-y: auto;
    @media (max-width: 600px) {
        grid-template-columns: minmax(0, 1fr);
    }
`;

const StyledResult = styled.div`
    position: relative;
    min-width: 0;
    border: 1px solid transparent;
    border-radius: 8px;
    &:hover,
    &:focus-within {
        border-color: #7aefdd;
        background: rgba(255, 255, 255, 0.04);
    }
`;

const StyledSelectButton = styled.button`
    position: absolute;
    inset: 0;
    z-index: 1;
    width: 100%;
    border: none;
    border-radius: inherit;
    background: transparent;
    cursor: pointer;
    &:focus-visible {
        outline: 2px solid #7aefdd;
        outline-offset: -2px;
    }
`;

export interface EntitySearchModalProps<T> {
    title: string;
    placeholder?: string;
    columns?: number;
    search: (term: string) => Promise<Array<T>>;
    getKey: (item: T) => string | number;
    getLabel: (item: T) => string;
    renderResult: (item: T) => ReactNode;
    onSelect: (item: T) => void;
    onClose: () => void;
}

export function EntitySearchModal<T>({
    title,
    placeholder = "Search...",
    columns = 1,
    search,
    getKey,
    getLabel,
    renderResult,
    onSelect,
    onClose,
}: EntitySearchModalProps<T>) {
    const [term, setTerm] = useState("");
    const [results, setResults] = useState<Array<T>>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasSearched, setHasSearched] = useState(false);
    const pending = useRef(false);

    const handleSearch = async () => {
        const query = term.trim();

        if (!query || pending.current) {
            return;
        }
        pending.current = true;
        setLoading(true);
        setError(null);
        setResults([]);
        setHasSearched(true);

        try {
            setResults(await search(query));
        } catch (error) {
            setError(getErrorMessage(error, "Search failed."));
        } finally {
            pending.current = false;
            setLoading(false);
        }
    };

    return (
        <EntityModal title={title} onClose={onClose} width={1040} minHeight={640} closeOnOutsideClick>
            <StyledSearchForm>
                <StyledSearchField>
                    <Input
                        value={term}
                        onChange={setTerm}
                        inputProps={{
                            placeholder,
                            "aria-label": title,
                            disabled: loading,
                            onKeyDown: (event) => {
                                if (event.key === "Enter") {
                                    event.preventDefault();
                                    event.stopPropagation();

                                    void handleSearch();
                                }
                            },
                        }}
                    />
                </StyledSearchField>
                <Button type="button" variant="primary" disabled={loading || !term.trim()} onClick={handleSearch}>
                    <Busy isBusy={loading}>Search</Busy>
                </Button>
            </StyledSearchForm>
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
            <StyledResults $columns={Math.max(1, Math.floor(columns))} aria-busy={loading}>
                {results.map((item, index) => (
                    <StyledResult key={`${getKey(item)}-${index}`}>
                        <Column inert aria-hidden="true">
                            {renderResult(item)}
                        </Column>
                        <StyledSelectButton
                            type="button"
                            aria-label={`Select ${getLabel(item)}`}
                            onClick={() => onSelect(item)}
                        />
                    </StyledResult>
                ))}
            </StyledResults>
            {hasSearched && !loading && !error && results.length === 0 && <Text>No results found.</Text>}
        </EntityModal>
    );
}
