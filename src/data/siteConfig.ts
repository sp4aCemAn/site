// Single source of truth for the whole site.
// Edit this file to make the site yours — every screen reads its content here.

export interface Socials {
  email?: string;
  discordUrl?: string;
  githubUrl?: string;
  twitterUrl?: string;
  linkedinUrl?: string;
  instagramUrl?: string;
  blueskyUrl?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
}

export interface NavLink {
  label: string;
  href: string;
}

/** A link box in a FramedCard: navigates with `href`, or copies `copy` on click. */
export interface CardLink {
  label: string;
  href?: string;
  copy?: string;
}

export interface ScreenContent {
  title: string;
  /**
   * Markdown, one array element per block. Multi-line blocks (lists, fences) are a
   * single element with `\n` inside it, because elements are joined with a blank line.
   * Optional: screens that render a framed card instead of a markdown flow omit it.
   */
  blurb?: string[];
  /** Text rows painted inside a framed card (e.g. the dotfiles screen). */
  lines?: { text: string }[];
}

export interface Article {
  slug: string;
  title: string;
  /** Display date, e.g. 2026-11-01. */
  date: string;
  summary: string;
  /** Markdown, one array element per block (see `ScreenContent.blurb`). */
  body: string[];
}

export const site = {
  name: "spaceman",
  tagline: "coolest man on earth B)",
  description: " ",
  navLinks: [
    { label: "Home", href: "/" },
    { label: "News", href: "/news" },
    { label: "Projects", href: "/projects" },
    { label: "dotfiles", href: "/dotfiles" },
    { label: "socials", href: "/socials" }

  ] satisfies NavLink[]
};

export const socials: Socials = {
  email: "jamesshufeltiii@gmail.com",
  discordUrl: "https://discord.com/users/389552006781599764",
  githubUrl: "https://github.com/sp4aceman",
  twitterUrl: "",
  linkedinUrl: "",
  instagramUrl: "",
  blueskyUrl: "",
  facebookUrl: "",
  tiktokUrl: ""
};

export const homeScreen: ScreenContent = {
  title: "Home",
  blurb: [
    site.tagline,
    "Hello welcome to my website. If you like any of my stuff feel free to hmu B)",
    "Open MENU to jump between screens, or toggle RAIN OFF to read in peace."
  ]
};

export const newsScreen: ScreenContent = {
  title: "News",
  blurb: [
    "No news yet... maybe ill start writing about stuff im working on",
    ""
  ]
};
export const projectsScreen: ScreenContent = {
  title: "Projects",
  blurb: [
    "## nvim plugins and personal tools that i made...",
    "-----------------------------------------------------------------------------",
    "a custom mcp server [ model context protocol ] made for nvim that connects with my terminal plugin",
    "[nvimcp](https://github.com/sp4aCemAn/nvimcp)",
    "-----------------------------------------------------------------------------",
    "my custom plugin that i use for separated term buffers + agent support for terminals",
    "[nvimterminals](https://github.com/sp4aCemAn/nvimterminals)",
    "-----------------------------------------------------------------------------",
    "## projects that are in progress. \"working\" proof of concept stuff",
    "check out this project an ai enabled multi user dungeon proof of concept. used cactus lm (self hosted) gemma e2b personally i used lm studio and gemma e4b. for the \"game master\" deets in the readme",
    "[ai mud](https://github.com/sp4aCemAn/ai-mud)"

  ]
};
export const dotfilesScreen: ScreenContent = {
  title: "Dotfiles",
  lines: [{ text: "configs i keep public" }]
};

/** Config repos shown as link boxes on the dotfiles card. */
export const dotfilesLinks: NavLink[] = [
  { label: "ghostty", href: "https://github.com/sp4aCemAn/ghostty-config" },
  { label: "tmux", href: "https://github.com/sp4aCemAn/tmux-config" },
  { label: "nvim config", href: "https://github.com/sp4aCemAn/nvimConfig" }
];

export const socialsScreen: ScreenContent = {
  title: "Socials"
};


export const coolStuffScreen: ScreenContent = {
  title: "Cool Stuff",
  blurb: [
    "small vibe-coded experiments, embedded live below. more coming soon.",
  ]
}


export const articles: Article[] = [

];

/** Boxes for the news screen, newest first. */
export const getNewsItems = () =>
  articles.map((article) => ({
    label: `${article.date} · ${article.title}`,
    href: `/news/${article.slug}`,
    summary: article.summary
  }));

/** Social fields that are set become link boxes (the MENU socials row and the
 * socials contact card). Empty strings are skipped, so filling a field in this
 * file is all it takes to put a link on screen. */
export const getSocialLinks = (): CardLink[] => {
  const links: CardLink[] = [];
  // if (socials.email) links.push({ label: "Email", copy: socials.email });
  return links.concat(
    (
      [
        ["Discord", socials.discordUrl],
        ["GitHub", socials.githubUrl],
        ["Twitter", socials.twitterUrl],
        ["LinkedIn", socials.linkedinUrl],
        ["Instagram", socials.instagramUrl],
        ["Bluesky", socials.blueskyUrl],
        ["Facebook", socials.facebookUrl],
        ["TikTok", socials.tiktokUrl]
      ] as [string, string | undefined][]
    )
      .filter((entry): entry is [string, string] => Boolean(entry[1]))
      .map(([label, href]) => ({ label, href }))
  );
};

/** One small vibe-coded project embedded live on the /coolstuff page. */
export interface CoolProject {
  title: string;
  blurb: string;
  /** https:// URL of the embedded app, or empty to hide the project. */
  url: string;
  /** Optional embed frame size in cells: [cols, rows], with the 2-row border included. */
  size?: [number, number];
  /** Optional link rendered below the embed (e.g. an artist credit). */
  credit?: { label: string; href: string };
  /** Optional source-repo link rendered below the credit (or in its place). */
  repo?: { label: string; href: string };
}

/** /coolstuff easter egg: each project is a title, blurb and live frame embed. */
export const coolProjects: CoolProject[] = [
  {
    title: "Web Audio Player",
    // PLACEHOLDER: owner to confirm blurb
    blurb: "A small vibe-coded web audio player. Utilizing webgpu for graphics rendering",
    // ?src= points the player at the song on this site; requires the player's src feature to be deployed
    url: "https://sp4aceman.github.io/webaudioplayer/?src=https%3A%2F%2Fsp4aceman.com%2Fmusic%2F7-3.m4a",
    size: [70, 40],
    credit: { label: "SONG: 7-3 BY BANDMEAT", href: "https://www.instagram.com/bandmeat/" },
    repo: { label: "SOURCE: WEBAUDIOPLAYER", href: "https://github.com/sp4aCemAn/webaudioplayer/tree/main" }
  }
];
