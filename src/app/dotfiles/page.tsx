import type { Metadata } from "next";
import FramedCard from "@/components/rainScreen/framedCard";
import TextScreen from "@/components/rainScreen/textScreen";
import { dotfilesLinks, dotfilesScreen, site } from "@/data/siteConfig";

export const metadata: Metadata = {
  title: `${site.name} - Dotfiles`,
};

export default function DotfilesPage() {
  return (
    <TextScreen title={dotfilesScreen.title} titleInCard>
      <FramedCard
        id="dotfiles"
        lines={[{ text: "configs i keep public" }]}
        links={dotfilesLinks}
      />
    </TextScreen>
  );
}
