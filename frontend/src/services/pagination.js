/**
 * Reusable paginated retrieval utility that respects backend pageSize limits,
 * deduplicates records by stable identifier, prevents infinite loops, and
 * propagates AbortSignal cancellation and API errors cleanly.
 */
export async function fetchAllPages(fetchPage, options = {}) {
  const {
    params = {},
    signal,
    pageSize = 200,
    maxPageSize = 200,
    maxPages = 100,
  } = options;

  const effectivePageSize = Math.min(
    Math.max(1, Number(pageSize) || maxPageSize),
    maxPageSize
  );

  const collected = [];
  const seenIds = new Set();
  let page = 1;
  let lastTotal = null;
  let pagesFetched = 0;

  while (page <= maxPages) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const response = await fetchPage(
      { ...params, page, pageSize: effectivePageSize },
      signal
    );

    pagesFetched += 1;
    const items = Array.isArray(response?.items) ? response.items : [];
    if (typeof response?.total === 'number') {
      lastTotal = response.total;
    }

    let addedThisPage = 0;
    for (const item of items) {
      const key = item && item.id !== undefined && item.id !== null ? String(item.id) : null;
      if (key !== null) {
        if (!seenIds.has(key)) {
          seenIds.add(key);
          collected.push(item);
          addedThisPage += 1;
        }
      } else {
        collected.push(item);
        addedThisPage += 1;
      }
    }

    if (items.length === 0 || addedThisPage === 0) {
      break;
    }

    if (lastTotal !== null) {
      if (collected.length >= lastTotal || items.length < effectivePageSize) {
        break;
      }
    } else if (items.length < effectivePageSize) {
      break;
    }

    page += 1;
  }

  return {
    items: collected,
    total: lastTotal !== null ? lastTotal : collected.length,
    page: 1,
    pageSize: effectivePageSize,
    pagesFetched,
  };
}
