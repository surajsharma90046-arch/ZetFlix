import { useState } from 'react';
import {
  Check,
  MessageSquare,
  Plus,
  Send,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import type { CommentItem, PostItem, VideoItem } from '../types';
import { api } from '../lib/api';
import { formatRelativeTime, formatViews } from '../lib/format';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';

interface PostsViewProps {
  posts: PostItem[];
  currentUserId: string | null;
  onCreatePost: () => void;
  onPostUpdated: (post: PostItem) => void;
  onPostDeleted: (postId: string) => void;
  onWatchVideo: (video: VideoItem) => void;
  onOpenChannel: (channelId: string) => void;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

const POST_FILTERS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All Posts' },
  { id: 'poll', label: 'Polls' },
  { id: 'quiz', label: 'Quizzes' },
  { id: 'image', label: 'Images' },
  { id: 'video', label: 'Video Updates' },
  { id: 'text', label: 'Text' },
];

export function PostsView({
  posts,
  currentUserId,
  onCreatePost,
  onPostUpdated,
  onPostDeleted,
  onWatchVideo,
  onOpenChannel,
  onRequireAuth,
  onToast,
}: PostsViewProps) {
  const [filter, setFilter] = useState('all');
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommentItem[]>>({});
  const [commentDraft, setCommentDraft] = useState('');

  const filtered = filter === 'all' ? posts : posts.filter((p) => p.postType === filter);

  const handleVote = async (postId: string, optionId: string) => {
    if (!currentUserId) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.votePost(postId, optionId);
      onPostUpdated(res.post);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not record vote');
    }
  };

  const handleLike = async (post: PostItem) => {
    if (!currentUserId) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.togglePostLike(post.id);
      onPostUpdated({ ...post, isLiked: res.isLiked, likesCount: res.likesCount });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to like post');
    }
  };

  const toggleComments = async (postId: string) => {
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
      return;
    }
    setOpenCommentsPostId(postId);
    try {
      const res = await api.getPostComments(postId);
      setCommentsByPost((prev) => ({ ...prev, [postId]: res.comments }));
    } catch {
      // Ignore
    }
  };

  const submitComment = async (e: React.FormEvent, post: PostItem) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireAuth();
      return;
    }
    if (!commentDraft.trim()) return;
    try {
      const res = await api.addPostComment(post.id, commentDraft.trim());
      setCommentsByPost((prev) => ({
        ...prev,
        [post.id]: [res.comment, ...(prev[post.id] ?? [])],
      }));
      onPostUpdated({ ...post, commentsCount: post.commentsCount + 1 });
      setCommentDraft('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to add comment');
    }
  };

  const handleDelete = async (postId: string) => {
    try {
      await api.deletePost(postId);
      onPostDeleted(postId);
      onToast('Post deleted');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete post');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Community Posts</h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Polls, quizzes, photo updates, and video announcements from creators.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreatePost}
          className="px-4 py-2 rounded-full bg-white text-black hover:bg-neutral-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Post</span>
        </button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {POST_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              filter === f.id
                ? 'bg-white text-black'
                : 'bg-[#272727] text-neutral-300 hover:bg-[#383838]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center rounded-2xl bg-[#181818] border border-white/10">
          <p className="text-sm text-neutral-300">No posts in this category yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((post) => (
            <article
              key={post.id}
              className="p-5 rounded-2xl bg-[#181818] border border-white/10 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenChannel(post.channelId)}
                  className="flex items-center gap-3 text-left cursor-pointer"
                >
                  <MediaImage
                    src={post.channelAvatar}
                    alt={post.channelName}
                    fallbackType="avatar"
                    className="w-10 h-10 rounded-full object-cover shrink-0"
                  />
                  <div>
                    <div className="text-sm font-bold text-white hover:underline flex items-center gap-1.5">
                      <span>{post.channelName}</span>
                      <VerifiedBadge verified={post.channelVerified} size="sm" />
                    </div>
                    <div className="text-xs text-neutral-400">
                      @{post.channelHandle.replace(/@+/g, '')} · {post.postType.toUpperCase()} ·{' '}
                      {formatRelativeTime(post.createdAt)}
                    </div>
                  </div>
                </button>
                {currentUserId === post.channelId && (
                  <button
                    type="button"
                    onClick={() => handleDelete(post.id)}
                    className="p-2 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-white/5 cursor-pointer"
                    aria-label="Delete post"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <p className="text-sm text-neutral-100 whitespace-pre-wrap leading-relaxed">
                {post.content}
              </p>

              {post.imageUrl && (
                <div className="rounded-xl overflow-hidden bg-black border border-white/10 max-h-[420px]">
                  <MediaImage
                    src={post.imageUrl}
                    alt="Post attachment"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {post.attachedVideo && (
                <div
                  onClick={() => onWatchVideo(post.attachedVideo!)}
                  className="flex flex-col sm:flex-row gap-3 p-3 rounded-xl bg-[#0f0f0f] border border-white/10 hover:border-white/25 cursor-pointer"
                >
                  <div className="w-full sm:w-44 aspect-video rounded-lg overflow-hidden bg-black shrink-0">
                    <MediaImage
                      src={post.attachedVideo.thumbnailUrl}
                      alt={post.attachedVideo.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-white line-clamp-2">
                      {post.attachedVideo.title}
                    </h4>
                    <p className="text-xs text-neutral-400 mt-1 tabular-nums">
                      {formatViews(post.attachedVideo.views)} · {post.attachedVideo.duration}
                    </p>
                  </div>
                </div>
              )}

              {post.pollOptions && post.pollOptions.length > 0 && (
                <div className="space-y-2">
                  {post.pollOptions.map((opt) => {
                    const pct =
                      post.totalVotes > 0 ? Math.round((opt.votes / post.totalVotes) * 100) : 0;
                    const isSelected = post.userVotedOptionId === opt.id;
                    const isQuizCorrect =
                      post.postType === 'quiz' &&
                      post.userVotedOptionId !== null &&
                      post.correctOptionId === opt.id;
                    const isQuizWrongSelected =
                      post.postType === 'quiz' &&
                      isSelected &&
                      post.correctOptionId !== opt.id;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleVote(post.id, opt.id)}
                        className={`relative w-full text-left px-4 py-2.5 rounded-xl border overflow-hidden transition-colors cursor-pointer ${
                          isQuizCorrect
                            ? 'border-emerald-500/60 bg-emerald-500/10'
                            : isQuizWrongSelected
                              ? 'border-red-500/60 bg-red-500/10'
                              : isSelected
                                ? 'border-sky-400 bg-sky-500/10'
                                : 'border-white/10 bg-[#0f0f0f] hover:border-white/25'
                        }`}
                      >
                        {post.userVotedOptionId && (
                          <div
                            className={`absolute inset-y-0 left-0 ${
                              isQuizCorrect ? 'bg-emerald-500/20' : 'bg-white/10'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <div className="relative flex items-center justify-between gap-3 text-sm">
                          <span className="flex items-center gap-2 text-white font-medium">
                            {isSelected && <Check className="w-4 h-4 text-sky-400 shrink-0" />}
                            <span>{opt.text}</span>
                          </span>
                          {post.userVotedOptionId && (
                            <span className="text-xs font-semibold text-neutral-300 tabular-nums shrink-0">
                              {pct}%
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                  <div className="text-xs text-neutral-400 tabular-nums">
                    {post.totalVotes} {post.totalVotes === 1 ? 'vote' : 'votes'}
                  </div>
                  {post.postType === 'quiz' && post.userVotedOptionId && post.quizExplanation && (
                    <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
                      {post.quizExplanation}
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center gap-4 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => handleLike(post)}
                  className={`flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                    post.isLiked ? 'text-sky-400' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <ThumbsUp className="w-4 h-4" />
                  <span className="tabular-nums">{post.likesCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleComments(post.id)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-neutral-400 hover:text-white cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span className="tabular-nums">{post.commentsCount}</span>
                </button>
              </div>

              {openCommentsPostId === post.id && (
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <form onSubmit={(e) => submitComment(e, post)} className="flex gap-2">
                    <input
                      type="text"
                      value={commentDraft}
                      onChange={(e) => setCommentDraft(e.target.value)}
                      placeholder="Write a comment..."
                      className="flex-1 bg-[#0f0f0f] border border-white/10 rounded-full px-3.5 py-1.5 text-xs text-white outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-full bg-white text-black text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Reply</span>
                    </button>
                  </form>
                  <div className="space-y-2.5">
                    {(commentsByPost[post.id] ?? []).map((c) => (
                      <div key={c.id} className="flex gap-2.5">
                        <MediaImage
                          src={c.userAvatar}
                          alt={c.userName}
                          fallbackType="avatar"
                          className="w-7 h-7 rounded-full object-cover shrink-0"
                        />
                        <div>
                          <div className="text-xs font-semibold text-neutral-300 flex items-center gap-1">
                            <span>@{c.userHandle.replace(/@+/g, '')}</span>
                            <VerifiedBadge verified={c.userVerified} size="xs" />
                            <span>· {formatRelativeTime(c.createdAt)}</span>
                          </div>
                          <p className="text-xs text-white mt-0.5">{c.text}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
