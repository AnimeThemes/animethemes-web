import styled from "styled-components";

import theme from "@/theme";

export const ReviewRecordGroup = styled.section`
    border: 1px solid color-mix(in srgb, ${theme.colors.text} 15%, transparent);
    border-radius: 8px;
    min-width: 0;

    > * + * {
        border-top: 1px solid color-mix(in srgb, ${theme.colors.text} 12%, transparent);
    }
`;
