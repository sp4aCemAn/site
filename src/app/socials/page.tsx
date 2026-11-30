import type { Metadata } from "next";
import FramedCard from "@/components/rainScreen/framedCard";
import TextScreen from "@/components/rainScreen/textScreen";
import { getSocialLinks, site, socialsScreen } from "@/data/siteConfig";

export const metadata: Metadata = {
  title: `${site.name} - Socials`,
};

export default function SocialsPage() {
  return (
    <TextScreen title={socialsScreen.title}>
      <FramedCard
        id="socials"
        label="CONTACT"
        lines={[
          { text: site.name, bold: true },
          { text: site.tagline, opacity: 0.6 },
        ]}
        links={getSocialLinks()}
      />
    </TextScreen>
  );
}
