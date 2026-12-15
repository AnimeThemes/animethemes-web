import styled from "styled-components";
import Link from "next/link";

import { faDiscord, faGithub, faReddit, faTwitter } from "@fortawesome/free-brands-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Solid } from "@/components/box/Solid";
import { Button } from "@/components/button/Button";
import { Container } from "@/components/container/Container";
import { Icon } from "@/components/icon/Icon";
import { Text } from "@/components/text/Text";
import theme from "@/theme";

const StyledFooter = styled(Solid)`
    margin-top: auto;
`;

const StyledContainer = styled(Container)`
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
`;

const StyledLinkList = styled(Column)`
    flex: 1;
    gap: 16px;
`;

const StyledSocialList = styled(Row)`
    flex: 2;
    justify-content: flex-end;
    align-items: flex-end;
    gap: 4px;

    @media (max-width: ${theme.breakpoints.mobileMax}) {
        flex-basis: 100%;
        justify-content: flex-start;
    }

    // To avoid overlap with scroll back to top button as window width gets smaller
    @media (max-width: ${theme.breakpoints.socialListMax}) and (min-width: ${theme.breakpoints.mobileMax}) {
        margin-right: 64px;
    }
`;

const StyledSocialButton = styled(Button).attrs({ variant: "silent", isCircle: true })`
    font-size: 1.2rem;
`;

const FooterLink = styled(Text).attrs({ as: Link })``;

const FooterTextLink = styled(FooterLink).attrs({
    link: true,
    block: true,
    color: "text-muted",
    noWrap: true,
})``;

export function Footer() {
    return (
        <StyledFooter>
            <StyledContainer>
                <StyledLinkList>
                    <FooterTextLink href="https://api-docs.animethemes.moe/wiki/general/guidelines/">Guidelines</FooterTextLink>
                    <FooterTextLink href="https://api-docs.animethemes.moe/wiki/general/faq/">FAQ</FooterTextLink>
                    <FooterTextLink href="https://api-docs.animethemes.moe/wiki/general/donate/">Donate</FooterTextLink>
                    <FooterTextLink as="a" href="https://api-docs.animethemes.moe" target="_blank">
                        API Documentation
                    </FooterTextLink>
                </StyledLinkList>
                <StyledLinkList>
                    <FooterTextLink href="https://api-docs.animethemes.moe/wiki/general/transparency/">Transparency</FooterTextLink>
                    <FooterTextLink href="https://api-docs.animethemes.moe/wiki/general/tos/">Terms of Service</FooterTextLink>
                    <FooterTextLink href="https://api-docs.animethemes.moe/wiki/general/privacy-policy/">Privacy Policy</FooterTextLink>
                    <FooterTextLink as="a" href="mailto:admin@animethemes.moe">
                        Contact
                    </FooterTextLink>
                </StyledLinkList>
                <StyledSocialList>
                    <StyledSocialButton
                        forwardedAs={FooterLink}
                        href="https://reddit.com/r/AnimeThemes"
                        target="_blank"
                        title="Reddit"
                    >
                        <Icon icon={faReddit} />
                    </StyledSocialButton>
                    <StyledSocialButton
                        forwardedAs={FooterLink}
                        href="https://discordapp.com/invite/m9zbVyQ"
                        target="_blank"
                        title="Discord"
                    >
                        <Icon icon={faDiscord} />
                    </StyledSocialButton>
                    <StyledSocialButton
                        forwardedAs={FooterLink}
                        href="https://twitter.com/AnimeThemesMoe"
                        target="_blank"
                        title="Twitter"
                    >
                        <Icon icon={faTwitter} />
                    </StyledSocialButton>
                    <StyledSocialButton
                        forwardedAs={FooterLink}
                        href="https://github.com/AnimeThemes"
                        target="_blank"
                        title="GitHub"
                    >
                        <Icon icon={faGithub} />
                    </StyledSocialButton>
                </StyledSocialList>
            </StyledContainer>
        </StyledFooter>
    );
}
