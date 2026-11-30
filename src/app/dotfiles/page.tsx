import type { Metadata } from "next";
import FramedCard from "@/components/rainScreen/framedCard";
import TextScreen from "@/components/rainScreen/textScreen";
import { dotfilesLinks, dotfilesScreen, site } from "@/data/siteConfig";

export const metadata: Metadata = {
  title: `${site.name} - Dotfiles`,
};

export default function DotfilesPage() {
  return (
    <TextScreen title={dotfilesScreen.title}>
      <FramedCard
        id="dotfiles"
        label="DOTFILES"
        lines={[{ text: "configs i keep public" }]}
        links={dotfilesLinks}
      />
    </TextScreen>
  );
}
