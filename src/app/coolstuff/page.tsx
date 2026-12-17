import type { Metadata } from "next";
import CoolProjectsBody from "@/components/rainScreen/coolProjectsBody";
import TextScreen from "@/components/rainScreen/textScreen";
import { coolProjects, coolStuffScreen, site } from "@/data/siteConfig";

export const metadata: Metadata = {
  title: `${site.name} - Cool Stuff`,
};

export default function CoolStuffPage() {
  return (
    <TextScreen title={coolStuffScreen.title}>
      <CoolProjectsBody screen={coolStuffScreen} projects={coolProjects} />
    </TextScreen>
  );
}
