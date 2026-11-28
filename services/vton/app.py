"""Opt-in inference service. Start with one local worker per device."""
from contextlib import asynccontextmanager
import os
from threading import Lock
from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from .engine import Engine, decode_image

infer_lock = Lock()


@asynccontextmanager
async def lifespan(app):
    app.state.engine = None
    app.state.reason = "Chưa cấu hình thư mục checkpoint."
    root = os.getenv("ATELIER_VTON_WEIGHTS")
    if root:
        try:
            app.state.engine = Engine(root,os.getenv("ATELIER_VTON_DEVICE","cuda"))
            app.state.reason = None
        except FileNotFoundError:
            app.state.reason = "Thiếu checkpoint FASHN hoặc DWPose trong thư mục cấu hình."
        except (RuntimeError,ValueError,OSError):
            app.state.reason = "Không nạp được model. Kiểm tra checksum, bộ nhớ và thiết bị."
    yield
    app.state.engine = None


app = FastAPI(title="Atelier Photo Try-On", lifespan=lifespan,docs_url=None,redoc_url=None)


class PhotoRequest(BaseModel):
    person: str = Field(max_length=6_666_720)
    garment: str = Field(max_length=6_666_720)
    category: Literal["tops","bottoms","one-pieces"]


@app.get("/health")
def health():
    return {"ok":True,"inference_ready":app.state.engine is not None,"reason":app.state.reason}


@app.post("/try-on")
def try_on(request: PhotoRequest):
    if app.state.engine is None:
        raise HTTPException(503,app.state.reason)
    if not infer_lock.acquire(blocking=False):
        raise HTTPException(429,"Dịch vụ đang xử lý một ảnh. Vui lòng thử lại.")
    try:
        person,garment = decode_image(request.person),decode_image(request.garment)
        return {"image":app.state.engine.generate(person,garment,request.category)}
    except ValueError as error:
        raise HTTPException(400,str(error)) from None
    except (RuntimeError,MemoryError):
        raise HTTPException(503,"Chưa xử lý được ảnh trên thiết bị inference.") from None
    finally:
        infer_lock.release()
