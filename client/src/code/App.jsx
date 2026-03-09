import React, { useEffect, useState } from 'react'
import Navbar from './Navbar'
import Post from './Post'
import Message from './Message'
import CreatePost from './CreatePost'
import CreateMessage from './CreateMessage'
import CommentsList from './CommentsList'
import AddComment from './AddComment'
import '../css/App.css'

const API_BASE = 'http://127.0.0.1:8000'

function PostView({ id }){
  const [post, setPost] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [commentsSignal, setCommentsSignal] = useState(0)

  useEffect(() =>{
    if (!id) return
    let mounted = true
    setLoading(true)
    fetch(`${API_BASE}/posts/${id}`)
      .then(r => r.json())
      .then(data => {
        if (!mounted) return
        // backend returns { post_id, post }
        setPost(data.post ?? data)
        setLoading(false)
      })
      .catch(err => {
        if (!mounted) return
        setError(err.message)
        setLoading(false)
      })
    return () => { mounted = false }
  }, [id])

  if (loading) return <div>Loading post #{id}…</div>
  if (error) return <div style={{color:'crimson'}}>Error: {error}</div>
  if (!post) return <div>No post found.</div>
  return (
    <div>
      <Post post={post} />
      <CommentsList postID={id} refreshSignal={commentsSignal} />
      <AddComment postID={id} onCreated={() => setCommentsSignal(s => s + 1)} />
    </div>
  )
}

function PostsList({ userID }){
  const [items, setItems] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(()=>{
    let mounted = true
    setLoading(true)
    fetch(`${API_BASE}/users/${userID}/posts`)
      .then(r => r.json())
      .then(data => {
        if (!mounted) return
        setItems(data.posts ?? data)
        setLoading(false)
      })
      .catch(err => { if (!mounted) return; setError(err.message); setLoading(false) })
    return () => { mounted = false }
  },[userID])

  if (loading) return <div>Loading posts…</div>
  if (error) return <div style={{color:'crimson'}}>Error: {error}</div>
  if (!items || items.length === 0) return <div>No posts.</div>

  return (
    <div>
      <h2>User {userID} posts</h2>
      <ul>
        {items.map((p, idx) => (
          <Post key={p.id ?? idx} post={p} />
        ))}
      </ul>
    </div>
  )
}

function AllPosts(){
  const [items, setItems] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(()=>{
    let mounted = true
    setLoading(true)
    fetch(`${API_BASE}/posts/`)
      .then(r => r.json())
      .then(data => { if (!mounted) return; setItems(data.posts ?? data); setLoading(false) })
      .catch(err => { if (!mounted) return; setError(err.message); setLoading(false) })
    return () => { mounted = false }
  },[])

  if (loading) return <div>Loading posts…</div>
  if (error) return <div style={{color:'crimson'}}>Error: {error}</div>
  if (!items || items.length === 0) return <div>No posts.</div>

  return (
    <div>
      <h2>All posts</h2>
      <ul>
        {items.map((p, idx) => (
          <Post key={p.id ?? idx} post={p} />
        ))}
      </ul>
    </div>
  )
}

function MessagesList({ userID }){
  const [items, setItems] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(()=>{
    let mounted = true
    setLoading(true)
    fetch(`${API_BASE}/users/${userID}/messages`)
      .then(r => r.json())
      .then(data => { if (!mounted) return; setItems(data.messages ?? data); setLoading(false) })
      .catch(err => { if (!mounted) return; setError(err.message); setLoading(false) })
    return () => { mounted = false }
  },[userID])

  if (loading) return <div>Loading messages…</div>
  if (error) return <div style={{color:'crimson'}}>Error: {error}</div>
  if (!items || items.length === 0) return <div>No messages.</div>

  return (
    <div>
      <h2>Messages</h2>
      <ul>
        {items.map((m, idx) => (
          <Message key={m.id ?? idx} message={m} />
        ))}
      </ul>
    </div>
  )
}

export default function App() {
  const [currentHash, setCurrentHash] = useState(window.location.hash)

  useEffect(()=>{
    function onHash(){ setCurrentHash(window.location.hash) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  },[])

  // routes handled via hash:
  // #post-<id>
  // #profile-<userID>
  // #messages
  // #posts
  let postMatch = currentHash.match(/#post-(\d+)/)
  let profileMatch = currentHash.match(/#profile-(\d+)/)
  const postId = postMatch ? Number(postMatch[1]) : null
  const profileId = profileMatch ? Number(profileMatch[1]) : null

  return (
    <div className="app">
      <Navbar/>
      {postId ? (
        <PostView id={postId} />
      ) : profileId ? (
        <PostsList userID={profileId} />
      ) : currentHash === '#messages' ? (
        <MessagesList userID={1} />
      ) : currentHash === '#posts' ? (
        <AllPosts />
      ) : currentHash === '#new-post' ? (
        <CreatePost />
      ) : currentHash === '#new-message' ? (
        <CreateMessage />
      ) : (
        <p style={{color:'#666'}}>Click "Posts" in the navbar to view all posts or choose Profile/Messages.</p>
      )}
    </div>
  )
}
