import React, { useState } from 'react'

const API_BASE = 'http://127.0.0.1:8000'

export default function CreateMessage(){
  const [senderID, setSenderID] = useState('1')
  const [receiverID, setReceiverID] = useState('2')
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    setSuccess(null)
    try{
      const body = { senderID: Number(senderID), receiverID: Number(receiverID), content }
      const res = await fetch(`${API_BASE}/message/`, {
        method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setSuccess('Message sent')
      setContent('')
    }catch(err){ setError(err.message) }
    finally{ setSubmitting(false) }
  }

  return (
    <div style={{maxWidth:700}}>
      <h2>Send Message</h2>
      <form onSubmit={handleSubmit}>
        <div style={{marginBottom:8}}>
          <label>Sender ID<br/>
            <input value={senderID} onChange={e=>setSenderID(e.target.value)} />
          </label>
        </div>
        <div style={{marginBottom:8}}>
          <label>Receiver ID<br/>
            <input value={receiverID} onChange={e=>setReceiverID(e.target.value)} />
          </label>
        </div>
        <div style={{marginBottom:8}}>
          <label>Message<br/>
            <textarea value={content} onChange={e=>setContent(e.target.value)} rows={4} style={{width:'100%'}} />
          </label>
        </div>
        <div>
          <button type="submit" disabled={submitting}>{submitting ? 'Sending…' : 'Send'}</button>
        </div>
        {error && <div style={{color:'crimson'}}>{error}</div>}
        {success && <div style={{color:'green'}}>{success}</div>}
      </form>
    </div>
  )
}
