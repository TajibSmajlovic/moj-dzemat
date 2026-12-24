export type PaginationStateArgs = {
  page: number;
  pageSize: number;
  totalItems: number;
};

export type PaginationState = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  skip: number;
  rangeStart: number;
  rangeEnd: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
};

export type LoadMorePaginationState = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  take: number;
  visibleItems: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
};

export const ADMIN_POSTS_PAGE_SIZE = 20;
export const ADMIN_QUESTIONS_PAGE_SIZE = 20;
/** Divisible by two and three, so every row of cards is full on tablets and computers. */
export const PUBLIC_POSTS_PAGE_SIZE = 12;

export function parsePageParam(value: string | null) {
  if (!value) return 1;

  const page = Number(value);

  if (!Number.isSafeInteger(page) || page < 1) {
    return 1;
  }

  return page;
}

export function getPaginationState({
  page,
  pageSize,
  totalItems,
}: PaginationStateArgs): PaginationState {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);
  const skip = (page - 1) * pageSize;

  return {
    page,
    pageSize,
    totalItems,
    totalPages,
    skip,
    rangeStart: totalItems === 0 ? 0 : skip + 1,
    rangeEnd: totalItems === 0 ? 0 : Math.min(skip + pageSize, totalItems),
    hasPreviousPage: page > 1,
    hasNextPage: totalPages > 0 && page < totalPages,
  };
}

export function getLoadMorePaginationState({
  page,
  pageSize,
  totalItems,
}: PaginationStateArgs): LoadMorePaginationState {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);
  const take = page * pageSize;

  return {
    page,
    pageSize,
    totalItems,
    totalPages,
    take,
    visibleItems: Math.min(take, totalItems),
    hasPreviousPage: page > 1,
    hasNextPage: totalPages > 0 && page < totalPages,
  };
}
