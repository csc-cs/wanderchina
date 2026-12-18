"use client";

import { useEffect, useState } from "react";

const API = "http://localhost:8080";

type Post = {
  id: number;
  title: string;
  status: string;
  author: { userId: number; nickname: string };
  upCount: number;
  downCount: number;
  commentCount: number;
  favoriteCount: number;
  userVote: "up" | "down" | null;
  userFavorited: boolean;
};

type Comment = {
  id: number;
  postId: number;
  parentCommentId: number | null;
  userId: number;
  nickname: string;
  content: string;
  replyCount: number;
  createdAt: string;
};

type VoteStats = {
  upCount: number;
  downCount: number;
  userVote: "up" | "down" | null;
};

type FavToggle = {
  favorited: boolean;
  favoriteCount: number;
};

export default function DemoPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [selected, setSelected] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [replies, setReplies] = useState<Record<number, Comment[]>>({});
  const [stats, setStats] = useState<VoteStats | null>(null);
  const [fav, setFav] = useState<FavToggle | null>(null);
  const [newComment, setNewComment] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [myFavs, setMyFavs] = useState<Post[]>([]);
  const [error, setError] = useState<string | null>(null);

  // 1. List published posts
  useEffect(() => {
    fetch(`${API}/api/posts?page=1&pageSize=20`, { credentials: "include" })
      .then((r) => r.json())
      .then((j) => {
        if (j.code !== 200) throw new Error(j.message);
        setPosts(j.data.items);
        if (j.data.items[0]) loadDetail(j.data.items[0].id);
      })
      .catch((e) => setError(String(e)));
  }, []);

  function loadDetail(postId: number) {
    setSelected(null);
    setComments([]);
    setReplies({});
    setStats(null);
    setFav(null);

    Promise.all([
      fetch(`${API}/api/posts/${postId}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${API}/api/posts/${postId}/comments?page=1&pageSize=20`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${API}/api/posts/${postId}/votes`, { credentials: "include" }).then((r) => r.json()),
    ])
      .then(([post, cmt, vote]: any) => {
        if (post.code !== 200) throw new Error(post.message);
        if (cmt.code !== 200) throw new Error(cmt.message);
        if (vote.code !== 200) throw new Error(vote.message);
        setSelected(post.data);
        setComments(cmt.data.items);
        setStats(vote.data);
        // Fetch favorite state separately (post-data doesn't include it in list)
        fetch(`${API}/api/posts/${postId}/favorite`, {
          method: "POST",
          credentials: "include",
        })
          .then((r) => r.json())
          .then((j) => setFav(j.data))
          .catch(() => setFav({ favorited: false, favoriteCount: post.data.favoriteCount }));
      })
      .catch((e) => setError(String(e)));
  }

  function loadReplies(commentId: number) {
    if (!selected) return;
    fetch(`${API}/api/posts/${selected.id}/comments/${commentId}/replies`, { credentials: "include" })
      .then((r) => r.json())
      .then((j) => {
        if (j.code === 200) setReplies((prev) => ({ ...prev, [commentId]: j.data }));
      });
  }

  function submitComment() {
    if (!selected || !newComment.trim()) return;
    fetch(`${API}/api/posts/${selected.id}/comments`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: newComment, parentCommentId: replyTo }),
    })
      .then((r) => r.json())
      .then((j) => {
        if (j.code !== 200) {
          setError(j.message);
          return;
        }
        setError(null);
        setNewComment("");
        setReplyTo(null);
        if (replyTo == null) loadDetail(selected.id);
      });
  }

  function vote(voteType: "up" | "down") {
    if (!selected) return;
    fetch(`${API}/api/posts/${selected.id}/vote`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voteType }),
    })
      .then((r) => r.json())
      .then((j) => {
        if (j.code !== 200) {
          setError(j.message);
          return;
        }
        setStats(j.data);
        loadDetail(selected.id);
      });
  }

  function toggleFav() {
    if (!selected) return;
    fetch(`${API}/api/posts/${selected.id}/favorite`, {
      method: "POST",
      credentials: "include",
    })
      .then((r) => r.json())
      .then((j) => {
        if (j.code !== 200) {
          setError(j.message);
          return;
        }
        setFav(j.data);
        loadDetail(selected.id);
      });
  }

  function loadMyFavs() {
    fetch(`${API}/api/users/me/favorites?page=1&pageSize=20`, { credentials: "include" })
      .then((r) => r.json())
      .then((j) => {
        if (j.code !== 200) {
          setError(j.message + " — needs JWT login");
          return;
        }
        setMyFavs(j.data.items);
        setError(null);
      });
  }

  return (
    <main style={{ maxWidth: 960, margin: "24px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif" }}>
      <h1>posts-interactions demo</h1>
      <p>
        后端 <code>localhost:8080</code> · 前端 <code>localhost:3000/demo</code>
      </p>
      {error && (
        <div style={{ background: "#fee", padding: 8, margin: "8px 0", borderRadius: 4 }}>
          ⚠ {error}
        </div>
      )}

      <section style={{ margin: "24px 0" }}>
        <h2>1. Posts（GET /api/posts）</h2>
        <p>Posts: {posts.length}</p>
        <ul>
          {posts.map((p) => (
            <li key={p.id}>
              <button onClick={() => loadDetail(p.id)} style={{ marginRight: 8 }}>
                #{p.id}
              </button>
              <strong>{p.title}</strong> — {p.status} — by {p.author.nickname}
            </li>
          ))}
        </ul>
      </section>

      {selected && (
        <section style={{ borderTop: "1px solid #ccc", paddingTop: 16, marginTop: 16 }}>
          <h2>2. Post Detail (#{selected.id} — 含 6 交互字段)</h2>
          <h3>{selected.title}</h3>
          <p>状态: {selected.status} · 作者: {selected.author.nickname}</p>
          <div style={{ display: "flex", gap: 12, margin: "12px 0", fontSize: 18 }}>
            <button onClick={() => vote("up")} disabled={!stats}>👍 {stats?.upCount ?? 0}</button>
            <button onClick={() => vote("down")} disabled={!stats}>👎 {stats?.downCount ?? 0}</button>
            <span>当前投票: <code>{stats?.userVote ?? "—"}</code></span>
            <button onClick={toggleFav}>
              {fav?.favorited ? "★ 已收藏" : "☆ 收藏"} ({fav?.favoriteCount ?? 0})
            </button>
          </div>
          <p>评论数: {selected.commentCount} · 收藏数: {selected.favoriteCount}</p>
        </section>
      )}

      {selected && (
        <section style={{ borderTop: "1px solid #ccc", paddingTop: 16 }}>
          <h2>3. Comments（GET /api/posts/{selected.id}/comments）</h2>
          <p>共 {comments.length} 条顶层评论</p>
          {comments.map((c) => (
            <div key={c.id} style={{ borderLeft: "3px solid #ddd", paddingLeft: 12, margin: "8px 0" }}>
              <p>
                <strong>{c.nickname}</strong>: {c.content}{" "}
                <small>({c.replyCount} 回复)</small>
              </p>
              <button onClick={() => { setReplyTo(c.id); loadReplies(c.id); }} style={{ marginRight: 8 }}>
                查看回复
              </button>
              <button onClick={() => setReplyTo(c.id)}>回复</button>
              {replies[c.id] && (
                <ul>
                  {replies[c.id].map((r) => (
                    <li key={r.id}>
                      <strong>{r.nickname}</strong>: {r.content}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          <h3>发布评论{replyTo != null && ` (回复 #${replyTo})`}</h3>
          <textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            rows={3}
            style={{ width: "100%", maxWidth: 480 }}
            placeholder="说点什么..."
          />
          <br />
          <button onClick={submitComment}>提交</button>
          {replyTo != null && (
            <button onClick={() => setReplyTo(null)} style={{ marginLeft: 8 }}>
              取消回复
            </button>
          )}
        </section>
      )}

      <section style={{ borderTop: "1px solid #ccc", paddingTop: 16, marginTop: 16 }}>
        <h2>4. My Favorites（GET /api/users/me/favorites，需 JWT）</h2>
        <button onClick={loadMyFavs}>加载我的收藏</button>
        <ul>
          {myFavs.map((p) => (
            <li key={p.id}>#{p.id} — {p.title}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}