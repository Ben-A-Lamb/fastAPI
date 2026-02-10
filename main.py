from fastapi import FastAPI, Request, UploadFile, File as UploadFileType, Depends
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from sqlmodel import SQLModel, Field, create_engine, Session, select

app = FastAPI()
sqlite_file_name = "database.db"
engine = create_engine(f"sqlite:///{sqlite_file_name}", echo=True, connect_args={"check_same_thread": False})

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

class MessageItem(SQLModel, table=True):
    id: int = Field(default=None, primary_key=True)
    senderID: int = Field(default=None, foreign_key="useritem.id")
    receiverID: int = Field(default=None, foreign_key="useritem.id")
    content: str

class AttachmentItem(SQLModel, table=True):
    id: int = Field(default=None, primary_key=True)
    filename: str
    filetype: str
    data: bytes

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
        return {"user_id": user_id, "posts": posts}

@app.get("/posts/{post_id}")
def read_post(post_id: int):
    with Session(engine) as session:
        post = session.exec(select(PostItem).where(PostItem.id == post_id)).first()
        return {"post_id": post_id, "post": post}

@app.get("/users/{user_id}/messages")
def read_user_messages(user_id: int):
    with Session(engine) as session:
        messages = session.exec(select(MessageItem).where((MessageItem.senderID == user_id) | (MessageItem.receiverID == user_id))).all()
        return {"user_id": user_id, "messages": messages}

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
def create_post(post: PostItem, attachment: UploadFile | None):
    data = None
    if attachment is not None:
        data = attachment.read()

    with Session(engine) as session:
        if attachment is not None:
            db_file = AttachmentItem(
                filename=attachment.filename,
                filetype=attachment.content_type,
                data=data,
            )
            session.add(db_file)
            session.commit()
            session.refresh(db_file)
    
    with Session(engine) as session:
        if attachment is not None:
            post.attachmentID = db_file.id
        session.add(post)
        session.commit()
        session.refresh(post)
        return {"success": True,
                "post": post}

@app.post("/message/")
def send_message(message: MessageItem):
    with Session(engine) as session:
        session.add(message)
        session.commit()
        session.refresh(message)
        return {"success": True,
                "message": message}

@app.post("/files")
async def upload_file(
    file: UploadFile = UploadFileType(...)):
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