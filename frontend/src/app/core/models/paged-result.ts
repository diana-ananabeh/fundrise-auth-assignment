/**
 * Matches FundRise.Core.DTOs.PagedResult<T>.
 * totalPages is a computed property on the C# record and is included in JSON.
 */
export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
