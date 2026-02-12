import React from 'react'
import '../css/Post.css'

const API_BASE = 'http://127.0.0.1:8000'

export default function Post({ post }){
    if (!post) return null

    return (
        <div className="post">
            <h2>{post.title}</h2>
            <p>{post.content}</p>
            {post.attachment && (
                <div className="post-attachment">
                    <div className="post-filename">{post.attachment.filename}</div>
                    <img className="post-img" src={`${API_BASE}/attachments/${post.attachment.id}/download`} alt={post.attachment.filename} />
                </div>
            )}
        </div>
    )
}