import React, { useEffect, useState } from 'react'
import '../css/Message.css'

const API_BASE = 'http://127.0.0.1:8000'
const userCache = new Map()

function Message({ message }){
    if (!message) return null

    const initialName = message.sender ?? (message.senderID ? `User ${message.senderID}` : 'Unknown sender')
    const [senderName, setSenderName] = useState(initialName)

    useEffect(() => {
        if (!message) return
        if (message.sender) { setSenderName(message.sender); return }
        const id = message.senderID
        if (!id) { setSenderName('Unknown sender'); return }

        if (userCache.has(id)) {
            setSenderName(userCache.get(id))
            return
        }

        let mounted = true;
        (async () => {
            try {
                const res = await fetch(`${API_BASE}/users/${id}`)
                if (!res.ok) throw new Error(`HTTP ${res.status}`)
                const data = await res.json()
                if (!mounted) return

                // Try multiple possible shapes returned by the API
                const name = data?.user?.name ?? data?.user?.username ?? data?.name ?? data?.username ?? `User ${id}`
                userCache.set(id, name)
                setSenderName(name)
                // Debug info to help track issues in browser console
                // eslint-disable-next-line no-console
            } catch (err) {
                if (!mounted) return
                // eslint-disable-next-line no-console
                console.warn('Failed to fetch user', id, err)
                setSenderName(`User ${id}`)
            }
        })()

        return () => { mounted = false }
    }, [message])

    return (
        <div className="message">
            <div className="sender">{senderName}</div>
            <div className="content">{message.content}</div>
        </div>
    )
}

export default Message