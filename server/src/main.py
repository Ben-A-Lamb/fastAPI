from fastapi import FastAPI, Request, UploadFile, File
from fastapi.responses import StreamingResponse
import io
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from sqlmodel import SQLModel, Field, create_engine, Session, select
from pathlib import Path

app = FastAPI()

# Enable CORS for the frontend dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
BASE_DIR = Path(__file__).resolve().parent.parent
db_dir = BASE_DIR / "db"
db_dir.mkdir(parents=True, exist_ok=True)
sqlite_path = db_dir / "database.db"
engine = create_engine(f"sqlite:///{sqlite_path.as_posix()}", echo=True, connect_args={"check_same_thread": False})

@app.on_event("startup")
def create_db_and_tables():
    SQLModel.metadata.create_all(engine)
    print("Database and tables created successfully.")


class UserItem(SQLModel, table=True):
    id: int = Field(default=None, primary_key=True)
    name: str
    email: str

class PostItem(SQLModel, table=True):
    id: int = Field(default=None, primary_key=True)
    userID: int = Field(default=None, foreign_key="useritem.id")
    title: str
    content: str = None
    attachmentID: int | None = Field(default=None, foreign_key="attachmentitem.id")

class PostCreate(SQLModel):
    userID: int
    title: str
    content: str | None = None

class MessageItem(SQLModel, table=True):
    id: int = Field(default=None, primary_key=True)
    senderID: int = Field(default=None, foreign_key="useritem.id")
    receiverID: int = Field(default=None, foreign_key="useritem.id")
    content: str

#HANDLE FILE UPLOAD
class AttachmentItem(SQLModel, table=True):
    id: int = Field(default=None, primary_key=True)
    filename: str
    filetype: str
    data: bytes


class CommentItem(SQLModel, table=True):
    id: int = Field(default=None, primary_key=True)
    postID: int = Field(default=None, foreign_key="postitem.id")
    userID: int = Field(default=None, foreign_key="useritem.id")
    content: str
    parentCommentID: int | None = Field(default=None, foreign_key="commentitem.id")


class PostLike(SQLModel, table=True):
    id: int = Field(default=None, primary_key=True)
    postID: int = Field(default=None, foreign_key="postitem.id")
    userID: int = Field(default=None, foreign_key="useritem.id")

# Get requests

@app.get("/")
def read_root():
    return {"Hello": "World"}

@app.get("/users/{user_id}")
def read_user(user_id: int):
    with Session(engine) as session:
        user = session.exec(select(UserItem).where(UserItem.id == user_id)).first()
        return {"user_id": user_id, "user": user}

@app.get("/users/{user_id}/posts")
def read_user_posts(user_id: int):
    with Session(engine) as session:
        posts = session.exec(select(PostItem).where(PostItem.userID == user_id)).all()
        out = []
        for p in posts:
            item = {"id": p.id, "userID": p.userID, "title": p.title, "content": p.content}
            if p.attachmentID:
                att = session.exec(select(AttachmentItem).where(AttachmentItem.id == p.attachmentID)).first()
                if att:
                    item["attachment"] = {"id": att.id, "filename": att.filename, "filetype": att.filetype}
            out.append(item)
        return {"user_id": user_id, "posts": out}

@app.get("/posts/")
def read_posts():
    print("Fetching all posts")
    with Session(engine) as session:
        posts = session.exec(select(PostItem)).all()
        out = []
        for p in posts:
            item = {"id": p.id, "userID": p.userID, "title": p.title, "content": p.content}
            if p.attachmentID:
                att = session.exec(select(AttachmentItem).where(AttachmentItem.id == p.attachmentID)).first()
                if att:
                    item["attachment"] = {"id": att.id, "filename": att.filename, "filetype": att.filetype}
            out.append(item)
        return {"posts": out}

@app.get("/posts/{post_id}")
def read_post(post_id: int):
    with Session(engine) as session:
        post = session.exec(select(PostItem).where(PostItem.id == post_id)).first()
        if not post:
            return JSONResponse(status_code=404, content={"detail": f"Post with id {post_id} not found."})

        result = {"id": post.id, "userID": post.userID, "title": post.title, "content": post.content}
        if post.attachmentID:
            att = session.exec(select(AttachmentItem).where(AttachmentItem.id == post.attachmentID)).first()
            if att:
                result["attachment"] = {"id": att.id, "filename": att.filename, "filetype": att.filetype}

        return {"post_id": post_id, "post": result}


@app.get("/posts/{post_id}/comments")
def read_post_comments(post_id: int):
    with Session(engine) as session:
        comments = session.exec(select(CommentItem).where(CommentItem.postID == post_id)).all()
        out = []
        for c in comments:
            out.append({"id": c.id, "postID": c.postID, "userID": c.userID, "content": c.content, "parentCommentID": c.parentCommentID})
        return {"post_id": post_id, "comments": out}


@app.post("/posts/{post_id}/comments")
def create_comment(post_id: int, comment: dict):
    # Expecting JSON with userID and content. Optional parentCommentID for replies.
    user_id = comment.get("userID")
    content = comment.get("content")
    parent_id = comment.get("parentCommentID")
    if user_id is None or content is None:
        return JSONResponse(status_code=422, content={"detail": "userID and content are required"})
    with Session(engine) as session:
        c = CommentItem(postID=post_id, userID=int(user_id), content=content, parentCommentID=(int(parent_id) if parent_id is not None else None))
        session.add(c)
        session.commit()
        session.refresh(c)
        return {"success": True, "comment": {"id": c.id, "postID": c.postID, "userID": c.userID, "content": c.content, "parentCommentID": c.parentCommentID}}


@app.get("/posts/{post_id}/likes")
def get_post_likes(post_id: int):
    with Session(engine) as session:
        likes = session.exec(select(PostLike).where(PostLike.postID == post_id)).all()
        users = [l.userID for l in likes]
        return {"post_id": post_id, "count": len(likes), "users": users}


@app.post("/posts/{post_id}/likes")
def toggle_post_like(post_id: int, body: dict):
    user_id = body.get("userID")
    if user_id is None:
        return JSONResponse(status_code=422, content={"detail": "userID is required"})
    with Session(engine) as session:
        existing = session.exec(select(PostLike).where((PostLike.postID == post_id) & (PostLike.userID == int(user_id)))).first()
        if existing:
            session.delete(existing)
            session.commit()
            liked = False
        else:
            new = PostLike(postID=post_id, userID=int(user_id))
            session.add(new)
            session.commit()
            liked = True
        count = len(session.exec(select(PostLike).where(PostLike.postID == post_id)).all())
        return {"post_id": post_id, "count": count, "liked": liked}

@app.get("/users/{user_id}/messages")
def read_user_messages(user_id: int):
    with Session(engine) as session:
        messages = session.exec(select(MessageItem).where((MessageItem.senderID == user_id) | (MessageItem.receiverID == user_id))).all()
        return {"user_id": user_id, "messages": messages}

@app.get("/attachments/{attachment_id}")
def read_attachment(attachment_id: int):
    with Session(engine) as session:
        attachment = session.exec(select(AttachmentItem).where(AttachmentItem.id == attachment_id)).first()
        if attachment:
            return {"attachment_id": attachment_id, "filename": attachment.filename, "filetype": attachment.filetype}
        else:
            return JSONResponse(status_code=404, content={"detail": f"Attachment with id {attachment_id} not found."})


@app.get("/attachments/{attachment_id}/download")
def download_attachment(attachment_id: int):
    """Stream raw attachment bytes with the correct content-type."""
    with Session(engine) as session:
        attachment = session.exec(select(AttachmentItem).where(AttachmentItem.id == attachment_id)).first()
        if not attachment:
            return JSONResponse(status_code=404, content={"detail": f"Attachment with id {attachment_id} not found."})

        buf = io.BytesIO(attachment.data)
        return StreamingResponse(buf, media_type=attachment.filetype, headers={"Content-Disposition": f"inline; filename=\"{attachment.filename}\""})

# Post requests
@app.post("/users/")
def create_user(user: UserItem):
    with Session(engine) as session:
        session.add(user)
        session.commit()
        session.refresh(user)
        return {"success": True,
                "user": user}

@app.post("/posts/")
async def create_post(request: Request):
    content_type = request.headers.get("content-type", "")

    if content_type.startswith("application/json"):
        body = await request.json()
        try:
            userID = int(body.get("userID"))
        except Exception:
            return JSONResponse(status_code=422, content={"detail": "userID is required and must be an integer"})
        title = body.get("title")
        if not title:
            return JSONResponse(status_code=422, content={"detail": "title is required"})
        content = body.get("content")

        with Session(engine) as session:
            post = PostItem(userID=userID, title=title, content=content)
            session.add(post)
            session.commit()
            session.refresh(post)
            return {"success": True, "post": post}

    elif content_type.startswith("multipart/form-data"):
        form = await request.form()
        userID_raw = form.get("userID")
        try:
            userID = int(userID_raw)
        except Exception:
            return JSONResponse(status_code=422, content={"detail": "userID form field is required and must be an integer"})
        title = form.get("title")
        if not title:
            return JSONResponse(status_code=422, content={"detail": "title form field is required"})
        content = form.get("content")
        attachment = form.get("attachment")

        # HANDLE FILE UPLOAD
        db_file = None
        if attachment is not None and getattr(attachment, "filename", None):
            data = await attachment.read()
            db_file = AttachmentItem(
                filename=attachment.filename,
                filetype=attachment.content_type,
                data=data,
            )
            with Session(engine) as session:
                session.add(db_file)
                session.commit()
                session.refresh(db_file)

        with Session(engine) as session:
            post = PostItem(userID=userID, title=title, content=content)
            if db_file is not None:
                post.attachmentID = db_file.id
            session.add(post)
            session.commit()
            session.refresh(post)
            return {"success": True, "post": post}

    else:
        return JSONResponse(status_code=415, content={"detail": "Unsupported Content-Type. Use application/json or multipart/form-data"})

@app.post("/message/")
def send_message(message: MessageItem):
    with Session(engine) as session:
        session.add(message)
        session.commit()
        session.refresh(message)
        return {"success": True,
                "message": message}

@app.post("/files")
async def upload_file(file: UploadFile = File(...)):
    data = await file.read()

    db_file = AttachmentItem(
        filename=file.filename,
        filetype=file.content_type,
        data=data,
    )
    with Session(engine) as session:
        session.add(db_file)
        session.commit()
        session.refresh(db_file)

    return {"id": db_file.id}

# Put requests

@app.put("/posts/{post_id}")
def update_post(post_id: int, post: PostItem):
    with Session(engine) as session:
        existing_post = session.exec(select(PostItem).where(PostItem.id == post_id)).first()
        if existing_post:
            for field, value in post.dict(exclude_unset=True).items():
                setattr(existing_post, field, value)
            session.add(existing_post)
            session.commit()
            session.refresh(existing_post)
            return {"post_id": post_id, "post": existing_post}
        else:
            return {"success": False, "message": f"Post with id {post_id} not found."}

# Delete requests
@app.delete("/posts/{post_id}")
def delete_post(post_id: int):
    with Session(engine) as session:
        post = session.exec(select(PostItem).where(PostItem.id == post_id)).first()
        if post:
            session.delete(post)
            session.commit()
            return {"success": True, "message": f"Post with id {post_id} deleted."}
        else:
            return {"success": False, "message": f"Post with id {post_id} not found."}

# Call as a put request so IDs don't require updating
@app.put("/attachments/delete/{attachment_id}")
def delete_attachment(attachment_id: int):
    with Session(engine) as session:
        attachment = session.exec(select(AttachmentItem).where(AttachmentItem.id == attachment_id)).first()
        if attachment:
            attachment.filename = "deleted"
            attachment.filetype = "deleted"
            attachment.data = b"deleted"
            session.add(attachment)
            session.commit()
            return {"success": True, "message": f"Attachment with id {attachment_id} marked as deleted."}
        else:
            return {"success": False, "message": f"Attachment with id {attachment_id} not found."}

@app.delete("/users/{user_id}")
def delete_user(user_id: int):

    # Delete all posts by the user
    with Session(engine) as session:
        posts = session.exec(select(PostItem).where(PostItem.userID == user_id)).all()
        for post in posts:
            session.delete(post)
        session.commit()
    
    # Delete all messages sent or received by the user
    with Session(engine) as session:
        messages = session.exec(select(MessageItem).where((MessageItem.senderID == user_id) | (MessageItem.receiverID == user_id))).all()
        for message in messages:
            session.delete(message)
        session.commit()

    # Deletes User
    with Session(engine) as session:
        user = session.exec(select(UserItem).where(UserItem.id == user_id)).first()
        if user:
            session.delete(user)
            session.commit()
            return {"success": True, "message": f"User with id {user_id} deleted."}
        else:
            return {"success": False, "message": f"User with id {user_id} not found."}

# Exceptions

@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    if exc.status_code == 404:
        return JSONResponse(
            status_code=404,
            content={
                "message": "This route does not exist",
                "path": request.url.path,
            },
        )
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
    )