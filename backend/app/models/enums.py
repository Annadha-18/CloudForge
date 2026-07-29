import enum


class UserRole(str, enum.Enum):
    ADMIN = "admin"
    USER = "user"


class ProjectSourceType(str, enum.Enum):
    ZIP_UPLOAD = "zip_upload"
    GITHUB = "github"


class AppFramework(str, enum.Enum):
    REACT = "react"
    NEXTJS = "nextjs"
    VUE = "vue"
    ANGULAR = "angular"
    STATIC_HTML = "static_html"
    NODE = "node"
    EXPRESS = "express"
    PYTHON = "python"
    FLASK = "flask"
    FASTAPI = "fastapi"
    DJANGO = "django"
    UNKNOWN = "unknown"


class DeploymentStatus(str, enum.Enum):
    PENDING = "pending"
    ANALYZING = "analyzing"
    BUILDING = "building"
    PUSHING = "pushing"
    DEPLOYING = "deploying"
    RUNNING = "running"
    FAILED = "failed"
    STOPPED = "stopped"


class NotificationLevel(str, enum.Enum):
    INFO = "info"
    SUCCESS = "success"
    WARNING = "warning"
    ERROR = "error"
