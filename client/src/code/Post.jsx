import React, { useEffect, useState } from 'react'
import '../css/Post.css'

const API_BASE = 'http://127.0.0.1:8000'
const userCache = new Map()
const CURRENT_USER_ID = 1

export default function Post({ post }){

    const idForInitial = post?.userID ?? null
    const initialName = post?.username ?? (idForInitial ? `User ${idForInitial}` : 'Unknown User')
    const [posterName, setPosterName] = useState(initialName)

    useEffect(() => {
        if (!post) return
        const id = post?.userID
        if (!id) { setPosterName('Unknown User'); return }

        if (userCache.has(id)) {
            setPosterName(userCache.get(id))
            return
        }

        let mounted = true;
        ;(async () => {
            try {
                const res = await fetch(`${API_BASE}/users/${id}`)
                if (!res.ok) throw new Error(`HTTP ${res.status}`)
                const data = await res.json()
                if (!mounted) return

                // Try multiple possible shapes returned by the API
                const name = data?.user?.name ?? data?.user?.username ?? data?.name ?? data?.username ?? `User ${id}`
                userCache.set(id, name)
                setPosterName(name)
            } catch (err) {
                if (!mounted) return
                console.warn('Failed to fetch user', id, err)
                setPosterName(`User ${id}`)
            }
        })()

        return () => { mounted = false }
    }, [post])

    const hasAttachment = !!post?.attachment

    const [likesCount, setLikesCount] = useState(0)
    const [liked, setLiked] = useState(false)

    useEffect(() => {
        let mounted = true
        async function loadLikes(){
            if (!post?.id) return
            try{
                const res = await fetch(`${API_BASE}/posts/${post.id}/likes`)
                if (!res.ok) return
                const data = await res.json()
                if (!mounted) return
                setLikesCount(data.count ?? 0)
                setLiked(Array.isArray(data.users) ? data.users.includes(CURRENT_USER_ID) : false)
            }catch(e){ }
        }
        loadLikes()
        return () => { mounted = false }
    }, [post?.id])

    const toggleLike = async () => {
        if (!post?.id) return
        try{
            const res = await fetch(`${API_BASE}/posts/${post.id}/likes`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ userID: CURRENT_USER_ID }) })
            if (!res.ok) return
            const data = await res.json()
            setLikesCount(data.count ?? likesCount)
            setLiked(Boolean(data.liked))
        }catch(e){ }
    }

    if (hasAttachment) {
        return (
            <div className="post">
                <div className="post-left">
                        <div className="post-left-inner">
                            <img
                                className="post-img"
                                src={post.attachment?.previewUrl ?? (post.attachment?.id ? `${API_BASE}/attachments/${post.attachment.id}/download` : '')}
                                alt={post.attachment?.filename ?? ''}
                            />
                        </div>
                </div>

                <div className="post-divider" />

                <div className="post-right">
                    <div className="post-content">
                        <div className="post-header">
                            <h2>
                                <a href={`#post-${post.id ?? ''}`} className="post-title-link">
                                    {post.title}
                                </a>
                            </h2>
                            <div className="post-username">{posterName}</div>
                        </div>

                        <div className="post-body">
                            <p>{post.content}</p>
                        </div>
                        <div className="post-actions" style={{marginTop:12}}>
                            <button onClick={toggleLike}>{liked ? 'Unlike' : 'Like'} ({likesCount})</button>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="post">
            <div className="post-right">
                <div className="post-content">
                    <div className="post-header">
                        <h2>
                            <a href={`#post-${post.id ?? ''}`} className="post-title-link">
                                {post.title}
                            </a>
                        </h2>
                        <div className="post-username">{posterName}</div>
                    </div>

                    <div className="post-body">
                        <p>{post.content}</p>
                    </div>
                    <div className="post-actions" style={{marginTop:12}}>
                        <button onClick={toggleLike}>{liked ? 'Unlike' : 'Like'} ({likesCount})</button>
                    </div>
                </div>
            </div>
        </div>
    )
}