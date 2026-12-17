import { useId } from "react";
import type { ComponentProps } from "react";
import styled from "styled-components";

import { Input } from "@/components/form/Input";

const StyledDatalist = styled.datalist`
    width: 100%;
`;

interface DatalistProps extends ComponentProps<typeof Input> {
    options: Array<string>;
}

export function Datalist({
    options,
    inputProps,
    ...props
}: DatalistProps) {
    const id = useId();

    return (
        <>
            <Input {...props} inputProps={{ ...inputProps, list: id }} />
            <StyledDatalist id={id}>
                {options.map((option) => (
                    <option key={option} value={option} label={option} />
                ))}
            </StyledDatalist>
        </>
    );
}