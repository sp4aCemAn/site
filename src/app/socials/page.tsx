import type { Metadata } from "next";
import ScreenBody from "@/components/rainScreen/screenBody";
import TextScreen from "@/components/rainScreen/textScreen";
import { socialsScreen, site } from "@/data/siteConfig";

export const metadata: Metadata = {
  title: `${site.name} - Socials`,
};

export default function SocialsPage() {
  return (
    <TextScreen title={socialsScreen.title}>
      <ScreenBody screen={socialsScreen} prefix="socials" />
    </TextScreen>
  );
}
