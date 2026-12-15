import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest } from './api.js';
import { fetchAllPages } from './pagination.js';
import { absencesApi, allocationsApi } from './resources.js';

describe('fetchAllPages & API error handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('clamps pageSize to maxPageSize and retrieves all pages with deduplication', async () => {
    const calls = [];
    const fetchPage = vi.fn(async (params) => {
      calls.push(params);
      if (params.page === 1) {
        return {
          items: [{ id: 'a1' }, { id: 'a2' }],
          total: 3,
          page: 1,
          pageSize: params.pageSize,
        };
      }
      return {
        items: [{ id: 'a2' }, { id: 'a3' }],
        total: 3,
        page: 2,
        pageSize: params.pageSize,
      };
    });

    const result = await fetchAllPages(fetchPage, {
      pageSize: 500,
      maxPageSize: 2,
    });

    expect(calls).toEqual([
      { page: 1, pageSize: 2 },
      { page: 2, pageSize: 2 },
    ]);
    expect(result.items).toEqual([{ id: 'a1' }, { id: 'a2' }, { id: 'a3' }]);
    expect(result.total).toBe(3);
    expect(result.pagesFetched).toBe(2);
  });

  it('handles empty responses and prevents infinite loops on duplicate pages', async () => {
    const emptyFetch = vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 200 }));
    const emptyRes = await fetchAllPages(emptyFetch);
    expect(emptyRes.items).toEqual([]);
    expect(emptyFetch).toHaveBeenCalledTimes(1);

    const loopFetch = vi.fn(async () => ({
      items: [{ id: 'same' }],
      total: 99,
      page: 1,
      pageSize: 1,
    }));
    const loopRes = await fetchAllPages(loopFetch, { pageSize: 1, maxPageSize: 1 });
    expect(loopRes.items).toEqual([{ id: 'same' }]);
    expect(loopFetch).toHaveBeenCalledTimes(2);
  });

  it('propagates partial retrieval errors instead of returning truncated data', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: [{ id: '1' }], total: 2, page: 1, pageSize: 1 })
      .mockRejectedValueOnce(new ApiError('Server error', { status: 500, code: 'INTERNAL_ERROR' }));

    await expect(fetchAllPages(fetchPage, { pageSize: 1, maxPageSize: 1 })).rejects.toThrow(
      'Server error'
    );
  });

  it('allocationsApi.listAll and absencesApi.listAll never exceed backend max pageSize 200', async () => {
    const urls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        urls.push(String(url));
        return {
          ok: true,
          headers: { get: () => 'application/json' },
          json: async () => ({ items: [{ id: 'x1' }], total: 1, page: 1, pageSize: 200 }),
        };
      })
    );

    await allocationsApi.listAll({ pageSize: 500 });
    await absencesApi.listAll({ pageSize: 500 });

    const u0 = new URL(urls[0]);
    const u1 = new URL(urls[1]);
    expect(u0.pathname).toMatch(/\/allocations$/);
    expect(u0.searchParams.get('page')).toBe('1');
    expect(u0.searchParams.get('pageSize')).toBe('200');
    expect(u1.pathname).toMatch(/\/absences$/);
    expect(u1.searchParams.get('page')).toBe('1');
    expect(u1.searchParams.get('pageSize')).toBe('200');
  });

  it('formats structured FastAPI 422 validation errors into sanitized ApiError messages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 422,
        headers: { get: () => 'application/json' },
        json: async () => ({
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed.',
          details: {
            errors: [
              {
                type: 'less_than_equal',
                loc: ['query', 'pageSize'],
                msg: 'Input should be less than or equal to 200',
              },
            ],
          },
        }),
      }))
    );

    await expect(apiRequest('/allocations?pageSize=500')).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      code: 'VALIDATION_ERROR',
      message:
        'Request validation failed. (query.pageSize: Input should be less than or equal to 200)',
      validationErrors: [
        {
          field: 'query.pageSize',
          message: 'Input should be less than or equal to 200',
          type: 'less_than_equal',
        },
      ],
    });
  });
});
