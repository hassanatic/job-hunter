"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { toast } from "sonner";
import { KANBAN_COLUMNS, type ApplicationStatus } from "@job-hunter/shared";
import { moveApplicationAction } from "@/server/actions";
import { OutcomeBadge } from "@/components/shared/status-badge";
import { cn, timeAgo } from "@/lib/utils";

export interface BoardCard {
  id: string;
  title: string;
  company: string;
  status: ApplicationStatus;
  outcome: "pending" | "positive" | "negative" | "neutral";
  lastActivityAt?: string;
  atsScore?: number;
}

function Card({ card, dragging }: { card: BoardCard; dragging?: boolean }) {
  return (
    <div
      className={cn(
        "cursor-grab rounded-lg border border-border bg-card p-3 shadow-sm transition-shadow active:cursor-grabbing",
        dragging && "rotate-2 shadow-lg",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{card.title}</div>
          <div className="truncate text-xs text-muted-foreground">{card.company}</div>
        </div>
        {typeof card.atsScore === "number" && (
          <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[0.65rem] font-medium text-primary">
            {card.atsScore}
          </span>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between">
        <OutcomeBadge outcome={card.outcome} />
        <span className="text-[0.65rem] text-muted-foreground">{timeAgo(card.lastActivityAt)}</span>
      </div>
    </div>
  );
}

function DraggableCard({ card }: { card: BoardCard }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: card.id });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={cn(isDragging && "opacity-40")}>
      <Card card={card} />
    </div>
  );
}

function Column({ status, label, cards }: { status: ApplicationStatus; label: string; cards: BoardCard[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div className="flex w-72 shrink-0 flex-col">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-sm font-medium">{label}</span>
        <span className="rounded-full bg-muted px-2 text-xs text-muted-foreground">{cards.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-32 flex-1 flex-col gap-2 rounded-xl border border-dashed p-2 transition-colors",
          isOver ? "border-primary bg-primary/5" : "border-border bg-muted/30",
        )}
      >
        {cards.map((c) => <DraggableCard key={c.id} card={c} />)}
      </div>
    </div>
  );
}

export function KanbanBoard({ initialCards }: { initialCards: BoardCard[] }) {
  const [cards, setCards] = React.useState(initialCards);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  React.useEffect(() => setCards(initialCards), [initialCards]);

  const active = cards.find((c) => c.id === activeId) ?? null;

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
  }

  async function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const overId = e.over?.id ? (String(e.over.id) as ApplicationStatus) : null;
    const cardId = String(e.active.id);
    const card = cards.find((c) => c.id === cardId);
    if (!card || !overId || card.status === overId) return;

    const prev = cards;
    setCards((cs) => cs.map((c) => (c.id === cardId ? { ...c, status: overId } : c))); // optimistic
    const res = await moveApplicationAction(cardId, overId);
    if (!res.ok) {
      setCards(prev);
      toast.error("Couldn't move application");
    } else {
      toast.success(`Moved to ${KANBAN_COLUMNS.find((k) => k.status === overId)?.label}`);
    }
  }

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {KANBAN_COLUMNS.map((col) => (
          <Column key={col.status} status={col.status} label={col.label} cards={cards.filter((c) => c.status === col.status)} />
        ))}
      </div>
      <DragOverlay>{active ? <Card card={active} dragging /> : null}</DragOverlay>
    </DndContext>
  );
}
