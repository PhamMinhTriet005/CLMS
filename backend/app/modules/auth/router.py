from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_parent
from app.db.models import ParentAccount
from app.db.session import get_db
from app.modules.auth.schemas import LoginRequest, ParentResponse, RegisterRequest, TokenResponse
from app.modules.auth.service import authenticate_parent, register_parent
from app.shared.schemas import DataResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=DataResponse[ParentResponse],
    status_code=status.HTTP_201_CREATED,
)
def register(
    payload: RegisterRequest, db: Session = Depends(get_db)
) -> DataResponse[ParentResponse]:
    return DataResponse(data=register_parent(db, payload))


@router.post("/login", response_model=DataResponse[TokenResponse])
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> DataResponse[TokenResponse]:
    return DataResponse(data=authenticate_parent(db, payload))


@router.get("/me", response_model=DataResponse[ParentResponse])
def me(parent: ParentAccount = Depends(get_current_parent)) -> DataResponse[ParentResponse]:
    return DataResponse(data=parent)
