import uuid

from sqlalchemy.orm import Session

from app.models.enums import NotificationLevel
from app.models.notification import Notification


def notify(db: Session, user_id: uuid.UUID, title: str, message: str, level: NotificationLevel = NotificationLevel.INFO) -> Notification:
    notification = Notification(user_id=user_id, title=title, message=message, level=level)
    db.add(notification)
    db.commit()
    db.refresh(notification)
    return notification
