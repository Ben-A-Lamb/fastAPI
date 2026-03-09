import React, { useEffect, useState } from 'react'
import AddComment from './AddComment'

const API_BASE = 'http://127.0.0.1:8000'
const userCache = new Map()

export default function CommentsList({ postID, refreshSignal }){
  const [items, setItems] = useState(null)
  const [localSignal, setLocalSignal] = useState(0)
  const [replyOpen, setReplyOpen] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(()=>{
    if (!postID) return
    let mounted = true
    setLoading(true)
    fetch(`${API_BASE}/posts/${postID}/comments`)
      .then(r => r.json())
      .then(async data => {
        if (!mounted) return
        const comments = data.comments ?? data

        // Initialize items with possible cached usernames
        const init = comments.map(c => ({ ...c, username: userCache.get(c.userID) ?? null }))
        if (!mounted) return
        setItems(init)

        // For any comment without a username, fetch the user and update cache + state
        const missing = [...new Map(init.filter(i => !i.username).map(i => [i.userID, i])).values()]
        for (const m of missing){
          try{
            const res = await fetch(`${API_BASE}/users/${m.userID}`)
            if (!res.ok) continue
            const u = await res.json()
            if (!mounted) break
            const name = u?.user?.name ?? u?.user?.username ?? u?.name ?? u?.username ?? `User ${m.userID}`
            userCache.set(m.userID, name)
            // update items replacing matching userID
            setItems(prev => prev ? prev.map(it => it.userID === m.userID ? { ...it, username: name } : it) : prev)
          }catch(e){ /* ignore individual user fetch errors */ }
        }

        setLoading(false)
      })
      .catch(err => { if (!mounted) return; setError(err.message); setLoading(false) })
    return () => { mounted = false }
  },[postID, refreshSignal, localSignal])

  if (loading) return <div>Loading comments…</div>
  if (error) return <div style={{color:'crimson'}}>Error: {error}</div>
  if (!items || items.length === 0) return <div>No comments.</div>

  // build nested comment tree
  const byParent = {}
  items.forEach(c => {
    const p = c.parentCommentID ?? 0
    if (!byParent[p]) byParent[p] = []
    byParent[p].push(c)
  })

  function renderComments(parent = 0, depth = 0){
    const list = byParent[parent] || []
    return list.map(c => (
      <li key={c.id} style={{padding:'8px 0',borderBottom:'1px solid #eee', marginLeft: depth ? depth * 16 : 0}}>
        <div style={{fontSize:12,color:'#666'}}>{c.username ?? `User ${c.userID}`}</div>
        <div>{c.content}</div>
        <div style={{marginTop:6}}>
          <button onClick={()=> setReplyOpen(replyOpen === c.id ? null : c.id)} style={{fontSize:12}}>Reply</button>
        </div>
        {replyOpen === c.id && (
          <div style={{marginTop:8}}>
            <AddComment postID={postID} parentCommentID={c.id} onCreated={() => { setReplyOpen(null); setLocalSignal(s => s + 1) }} />
          </div>
        )}
        {/* render replies inside a nested ul to keep valid nesting */}
        { (byParent[c.id] && byParent[c.id].length > 0) && (
          <ul style={{listStyle:'none',padding:0,marginTop:8}}>
            {renderComments(c.id, depth + 1)}
          </ul>
        )}
      </li>
    ))
  }

  return (
    <div>
      <h3>Comments ({items.length})</h3>
      <ul style={{listStyle:'none',padding:0}}>
        {renderComments(0,0)}
      </ul>
    </div>
  )
}
