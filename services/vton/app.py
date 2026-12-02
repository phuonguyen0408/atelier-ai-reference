"""Opt-in inference service. Start with one local worker per device."""
from contextlib import asynccontextmanager
import os
import logging
from threading import Lock
from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, model_validator, ConfigDict

from .engine import Engine, decode_image

infer_lock = Lock()
logger = logging.getLogger('atelier.vton')
logger.setLevel(logging.INFO)
if not logger.handlers:
    logger.addHandler(logging.StreamHandler())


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


class GarmentRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    garment: str = Field(max_length=6_666_720)


class PhotoRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    person: str = Field(max_length=6_666_720)
    top: GarmentRequest | None = None
    bottom: GarmentRequest | None = None
    dress: GarmentRequest | None = None
    # Legacy single-item clients use this same endpoint during migration.
    garment: str | None = Field(default=None,max_length=6_666_720)
    category: Literal["tops","bottoms","one-pieces"] | None = None

    @model_validator(mode='after')
    def selection(self):
        if self.dress is not None and (self.top is not None or self.bottom is not None):
            raise ValueError('Chọn đầm riêng, không kết hợp đầm với áo/quần.')
        if self.top is not None or self.bottom is not None or self.dress is not None:
            if self.garment is not None or self.category is not None:
                raise ValueError('Không trộn request áo/quần với request cũ.')
        elif self.garment is None or self.category is None:
            raise ValueError('Chọn ít nhất một áo, quần hoặc đầm/váy liền.')
        return self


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
        person = decode_image(request.person)
        if request.dress is not None:
            garment=decode_image(request.dress.garment)
            return app.state.engine.generate_dress(person,garment)
        if request.top is not None or request.bottom is not None:
            top = decode_image(request.top.garment) if request.top else None
            bottom = decode_image(request.bottom.garment) if request.bottom else None
            return app.state.engine.generate_outfit(person,top,bottom)
        garment = decode_image(request.garment)
        return {"image":app.state.engine.generate(person,garment,request.category)}
    except ValueError as error:
        raise HTTPException(400,str(error)) from None
    except (RuntimeError,MemoryError):
        raise HTTPException(503,"Chưa xử lý được ảnh trên thiết bị inference.") from None
    finally:
        infer_lock.release()
