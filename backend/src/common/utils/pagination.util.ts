import { Request } from 'express';

export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 20;
export const DEFAULT_PAGE = 1;

export interface PaginationQuery {
  page: number;
  size: number;
  sort?: string;
  order?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export function parsePaginationQuery(req: Request): PaginationQuery {
  const page = Math.max(1, parseInt(String(req.query['page'] ?? DEFAULT_PAGE), 10) || DEFAULT_PAGE);
  const size = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, parseInt(String(req.query['size'] ?? DEFAULT_PAGE_SIZE), 10) || DEFAULT_PAGE_SIZE)
  );
  const sort = typeof req.query['sort'] === 'string' ? req.query['sort'] : undefined;
  const order =
    req.query['order'] === 'desc' || req.query['order'] === 'asc'
      ? (req.query['order'] as 'asc' | 'desc')
      : 'desc';

  return { page, size, sort, order };
}

export function buildPaginatedResult<T>(
  items: T[],
  total: number,
  query: PaginationQuery
): PaginatedResult<T> {
  return {
    items,
    total,
    page: query.page,
    size: query.size,
    totalPages: Math.ceil(total / query.size),
  };
}

export function getSkip(query: PaginationQuery): number {
  return (query.page - 1) * query.size;
}
