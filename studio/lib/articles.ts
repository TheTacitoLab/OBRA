import { useEffect, useState } from "react";
import { useClient } from "sanity";
import { insightPath } from "@/lib/insights/paths";
import { API_VERSION } from "./env";

/** A published article an editor can link to or relate. */
export type LinkableArticle = { id: string; title: string; path: string; category: string; products: string[] };

const QUERY = '*[_type == "insight" && !(_id in path("drafts.**")) && !(_id in path("versions.**")) && defined(slug.current)]{_id, title, "slug": slug.current, category, products}';

/** Published articles only: drafts and withdrawn pieces can never be linked. */
export function usePublishedArticles(): LinkableArticle[] | null {
  const client = useClient({ apiVersion: API_VERSION });
  const [articles, setArticles] = useState<LinkableArticle[] | null>(null);
  useEffect(() => {
    let live = true;
    client
      .fetch<{ _id: string; title?: string; slug: string; category?: string; products?: string[] }[]>(QUERY, {}, { perspective: "published" })
      .then((docs) => {
        if (!live) return;
        const cms = docs.map((doc) => ({ id: doc._id, title: doc.title ?? doc.slug, path: insightPath(doc.slug), category: doc.category ?? "", products: doc.products ?? [] }));
        setArticles(cms.sort((a, b) => a.title.localeCompare(b.title)));
      })
      .catch(() => live && setArticles([]));
    return () => {
      live = false;
    };
  }, [client]);
  return articles;
}

/** People profiles, for the author, reviewer and owner pickers. */
export type PersonOption = { profileId: string; name: string; role?: string; bylineApproved?: boolean };

export function usePeople(): PersonOption[] | null {
  const client = useClient({ apiVersion: API_VERSION });
  const [people, setPeople] = useState<PersonOption[] | null>(null);
  useEffect(() => {
    let live = true;
    client
      .fetch<PersonOption[]>('*[_type == "person" && defined(profileId)] | order(name asc){profileId, name, role, bylineApproved}', {}, { perspective: "published" })
      .then((docs) => live && setPeople(docs))
      .catch(() => live && setPeople([]));
    return () => {
      live = false;
    };
  }, [client]);
  return people;
}
