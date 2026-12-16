import { SEARCH_PATH } from "@/lib/insights/paths";
import { MAX_QUERY } from "@/lib/insights/search";

/**
 * The library's search box: an ordinary GET form to /insights/search/, so
 * it submits without JavaScript and the results page can be bookmarked.
 * Clear empties the box (and, on the results page, the results).
 */
export function SearchForm({ id = "insights-search" }: { id?: string }) {
  return (
    <form role="search" action={SEARCH_PATH} method="get" className="insight-search" aria-label="Search Insights">
      <label htmlFor={id} className="insight-search__label type-meta">
        Search Insights
      </label>
      <div className="insight-search__row">
        <input
          id={id}
          name="q"
          type="search"
          maxLength={MAX_QUERY}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          className="insight-search__input"
          placeholder="e.g. minimum order, goods-in date"
          data-search-input
        />
        <button type="submit" className="insight-search__button">
          Search
        </button>
        <button type="reset" className="insight-search__reset">
          Clear
        </button>
      </div>
    </form>
  );
}
