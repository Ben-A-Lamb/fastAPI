import React, { useState } from 'react'

const API_BASE = 'http://127.0.0.1:8000'

export default function AddComment({ postID, parentCommentID = null, onCreated }){
  const [userID, setUserID] = useState('1')
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try{
      const body = { userID: Number(userID), content }
      if (parentCommentID != null) body.parentCommentID = Number(parentCommentID)
      const res = await fetch(`${API_BASE}/posts/${postID}/comments`, {
        method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setContent('')
      if (onCreated) onCreated(data.comment ?? data)
    }catch(err){ setError(err.message) }
    finally{ setSubmitting(false) }
  }

  return (
    <div style={{marginTop:12}}>
      <h3>{parentCommentID ? 'Reply' : 'Add Comment'}</h3>
      <form onSubmit={handleSubmit}>
        <div style={{marginBottom:8}}>
          <label>User ID<br/>
            <input value={userID} onChange={e=>setUserID(e.target.value)} style={{width:80}} />
          </label>
        </div>
        <div style={{marginBottom:8}}>
          <label>Comment<br/>
            <textarea required value={content} onChange={e=>setContent(e.target.value)} rows={3} style={{width:'100%'}} />
          </label>
        </div>
        <div>
          <button type="submit" disabled={submitting}>{submitting ? 'Posting…' : 'Post Comment'}</button>
        </div>
        {error && <div style={{color:'crimson'}}>{error}</div>}
      </form>
    </div>
  )
}
