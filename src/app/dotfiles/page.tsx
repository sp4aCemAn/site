import type { Metadata } from "next";
import ScreenBody from "@/components/rainScreen/screenBody";
import TextScreen from "@/components/rainScreen/textScreen";
import { dotfilesScreen, site } from "@/data/siteConfig";

export const metadata: Metadata = {
  title: `${site.name} - Dotfiles`,
};

export default function DotfilesPage() {
  return (
    <TextScreen title={dotfilesScreen.title}>
      <ScreenBody screen={dotfilesScreen} prefix="dotfiles" />
    </TextScreen>
  );
}
