/**
 * Matches FundRise.Core.DTOs.Comments.CommentResponse.
 */
export interface CommentResponse {
  id: number;
  campaignId: number;
  userId: number;
  userName: string;
  userPhotoUrl: string | null;
  parentId: number | null;
  text: string;
  createdAt: string;
  replies: CommentResponse[];
}

/**
 * Request for creating a top-level campaign comment.
 * Replies use a separate endpoint.
 */
export interface CreateCommentRequest {
  text: string;
}

/**
 * Matches the backend CreateCommentValidator.
 */
export const COMMENT_MAX_LENGTH = 1000;