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
