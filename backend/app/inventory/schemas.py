import uuid
from datetime import datetime

from pydantic import BaseModel, Field, model_validator

from app.models.enums import InventoryAssignmentStatus, InventoryTicketStatus


class InventoryItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    sku: str | None = Field(None, max_length=128)
    barcode: str | None = Field(None, max_length=128)
    item_type: str | None = Field(None, max_length=128)
    description: str | None = None


class InventoryItemUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=255)
    sku: str | None = Field(None, max_length=128)
    barcode: str | None = Field(None, max_length=128)
    item_type: str | None = Field(None, max_length=128)
    description: str | None = None


class ActiveAssignmentBrief(BaseModel):
    id: uuid.UUID
    status: InventoryAssignmentStatus
    assigned_to_id: uuid.UUID | None
    assignee_name: str | None

    model_config = {"from_attributes": True}


class InventoryItemOut(BaseModel):
    id: uuid.UUID
    sku: str | None
    barcode: str | None
    name: str
    item_type: str | None
    description: str | None
    created_at: datetime
    active_assignment: ActiveAssignmentBrief | None = None

    model_config = {"from_attributes": True}


class CreateAssignmentBody(BaseModel):
    assigned_to_id: uuid.UUID


class AssignmentDecisionBody(BaseModel):
    accept: bool


class InventoryAssignmentOut(BaseModel):
    id: uuid.UUID
    item_id: uuid.UUID
    item_name: str
    assigned_by_id: uuid.UUID | None
    assigned_to_id: uuid.UUID | None
    assignee_name: str | None
    assigner_name: str | None
    status: InventoryAssignmentStatus
    created_at: datetime

    model_config = {"from_attributes": True}


class InventoryTicketCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None


class InventoryTicketUpdate(BaseModel):
    status: InventoryTicketStatus
    fulfilled_item_id: uuid.UUID | None = None

    @model_validator(mode="after")
    def _fulfilled_rejected_rules(self) -> InventoryTicketUpdate:
        if self.status == InventoryTicketStatus.fulfilled and self.fulfilled_item_id is None:
            raise ValueError("fulfilled_item_id is required when status is fulfilled")
        if self.status == InventoryTicketStatus.rejected and self.fulfilled_item_id is not None:
            raise ValueError("fulfilled_item_id must be empty when status is rejected")
        return self


class InventoryTicketOut(BaseModel):
    id: uuid.UUID
    title: str
    description: str | None
    status: InventoryTicketStatus
    requester_id: uuid.UUID
    requester_name: str | None
    fulfilled_item_id: uuid.UUID | None
    fulfilled_item_name: str | None
    resolved_by_id: uuid.UUID | None
    resolver_name: str | None
    created_at: datetime
    resolved_at: datetime | None
