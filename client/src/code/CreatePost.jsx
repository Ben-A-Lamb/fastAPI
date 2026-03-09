import React, { useState, useEffect } from 'react'
import Post from './Post'

const API_BASE = 'http://127.0.0.1:8000'

export default function CreatePost(){
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [userID, setUserID] = useState('1')
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  useEffect(()=>{
    if (!file){ setPreviewUrl(null); return }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  },[file])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try{
      // Use multipart/form-data so backend can save attachment and post together
      const fd = new FormData()
      fd.append('userID', userID)
      fd.append('title', title)
      fd.append('content', content)
      if (file) fd.append('attachment', file)

      const res = await fetch(`${API_BASE}/posts/`, { method: 'POST', body: fd })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      // backend returns created post in { success, post } or similar; try common shapes
      const newPost = data.post ?? data
      // navigate to created post if id present
      const id = newPost?.id ?? newPost?.post?.id ?? data?.post_id
      if (id) window.location.hash = `#post-${id}`
      else {
        // fallback: clear form and show success
        setTitle('')
        setContent('')
        setFile(null)
        setPreviewUrl(null)
      }
    }catch(err){
      setError(err.message)
    }finally{
      setSubmitting(false)
    }
  }

  const previewPost = {
    id: null,
    userID: Number(userID),
    title,
    content,
    attachment: file ? { filename: file.name, previewUrl } : null,
    username: null,
  }

  return (
    <div style={{maxWidth:900}}>
      <h2>Create Post</h2>
      <form onSubmit={handleSubmit} style={{marginBottom:20}}>
        <div style={{marginBottom:8}}>
          <label>Title<br/>
            <input required value={title} onChange={e=>setTitle(e.target.value)} style={{width:'100%'}} />
          </label>
        </div>
        <div style={{marginBottom:8}}>
          <label>Content<br/>
            <textarea value={content} onChange={e=>setContent(e.target.value)} style={{width:'100%'}} rows={4} />
          </label>
        </div>
        <div style={{display:'flex',gap:12,alignItems:'center',marginBottom:8}}>
          <label>User ID
            <input value={userID} onChange={e=>setUserID(e.target.value)} style={{width:80,marginLeft:8}} />
          </label>
          <label>Attachment
            <input type="file" onChange={e=>setFile(e.target.files?.[0] ?? null)} style={{marginLeft:8}} />
          </label>
        </div>
        <div style={{marginBottom:8}}>
          <button type="submit" disabled={submitting}>{submitting ? 'Creating…' : 'Create Post'}</button>
        </div>
        {error && <div style={{color:'crimson'}}>Error: {error}</div>}
      </form>

      <h3>Preview</h3>
      <Post post={previewPost} />
    </div>
  )
}
