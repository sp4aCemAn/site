import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GridText from "@/components/text/gridText";
import ArticleBody from "@/components/rainScreen/articleBody";
import { TITLE_TOP } from "@/components/rainScreen/screenBody";
import TextScreen from "@/components/rainScreen/textScreen";
import { articles, site } from "@/data/siteConfig";

export const dynamicParams = false;

// `output: 'export'` refuses to build a dynamic route with zero params, so an
// empty blog still emits this one placeholder page.
const EMPTY_SLUG = "unpublished";

export function generateStaticParams() {
  return articles.length > 0
    ? articles.map((article) => ({ slug: article.slug }))
    : [{ slug: EMPTY_SLUG }];
}

type Params = Promise<{ slug: string }>;

function findArticle(slug: string) {
  const index = articles.findIndex((article) => article.slug === slug);
  return index >= 0 ? { article: articles[index], index } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const found = findArticle(slug);
  return {
    title: found ? `${site.name} - ${found.article.title}` : `${site.name} - News`,
    description: found?.article.summary,
  };
}

export default async function ArticlePage({ params }: { params: Params }) {
  const { slug } = await params;
  const found = findArticle(slug);

  if (!found) {
    // Reachable only while `articles` is empty; unknown slugs still 404.
    if (articles.length > 0) notFound();
    return (
      <TextScreen title="News">
        <GridText
          id="no-articles"
          text="Nothing is published yet."
          row={TITLE_TOP}
          opacity={0.85}
        />
      </TextScreen>
    );
  }

  const { article, index } = found;
  return (
    <TextScreen title={article.title}>
      <ArticleBody article={article} newer={articles[index - 1]} older={articles[index + 1]} />
    </TextScreen>
  );
}
