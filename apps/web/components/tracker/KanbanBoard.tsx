'use client';

import { useState, useOptimistic, startTransition } from 'react';
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors, closestCorners, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { ApplicationCard } from './ApplicationCard';
import { updateApplicationStatus } from '@/app/app/tracker/actions';
import { cn } from '@/lib/utils';

export type Status =
  | 'saved' | 'considering' | 'tailoring' | 'ready' | 'applied'
  | 'oa' | 'phone_screen' | 'technical' | 'final'
  | 'offer' | 'rejected' | 'ghosted' | 'archived';

export interface TrackerApp {
  id: string;
  status: Status;
  matchScore: number | null;
  notes: string | null;
  statusUpdatedAt: Date;
  appliedAt: Date | null;
  job: {
    id: string;
    company: string;
    title: string;
    location: string | null;
    term: string | null;
    applyUrl: string;
  };
}

const COLUMNS: { id: Status; label: string; tone: string }[] = [
  { id: 'saved',        label: 'Saved',        tone: 'border-slate-300 dark:border-slate-700' },
  { id: 'tailoring',    label: 'Tailoring',    tone: 'border-amber-300 dark:border-amber-800' },
  { id: 'ready',        label: 'Ready',        tone: 'border-sky-300 dark:border-sky-800' },
  { id: 'applied',      label: 'Applied',      tone: 'border-indigo-300 dark:border-indigo-800' },
  { id: 'oa',           label: 'OA',           tone: 'border-violet-300 dark:border-violet-800' },
  { id: 'phone_screen', label: 'Phone',        tone: 'border-fuchsia-300 dark:border-fuchsia-800' },
  { id: 'technical',    label: 'Technical',    tone: 'border-purple-300 dark:border-purple-800' },
  { id: 'final',        label: 'Final',        tone: 'border-pink-300 dark:border-pink-800' },
  { id: 'offer',        label: 'Offer',        tone: 'border-emerald-300 dark:border-emerald-800' },
  { id: 'rejected',     label: 'Rejected',     tone: 'border-rose-300 dark:border-rose-800' },
];

interface Props { applications: TrackerApp[] }

export function KanbanBoard({ applications }: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useOptimistic(applications);

  const byStatus = COLUMNS.reduce((acc, col) => {
    acc[col.id] = optimistic.filter(a => a.status === col.id);
    return acc;
  }, {} as Record<Status, TrackerApp[]>);

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const appId = String(active.id);
    const overId = String(over.id);
    const app = optimistic.find(a => a.id === appId);
    if (!app) return;

    // overId is either a column id or another card's id
    const targetCol = COLUMNS.find(c => c.id === overId)
      ? (overId as Status)
      : optimistic.find(a => a.id === overId)?.status;
    if (!targetCol || targetCol === app.status) return;

    startTransition(async () => {
      setOptimistic(optimistic.map(a => a.id === appId ? { ...a, status: targetCol } : a));
      await updateApplicationStatus(appId, targetCol);
    });
  }

  const activeApp = activeId ? optimistic.find(a => a.id === activeId) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={(e) => setActiveId(String(e.active.id))}
      onDragEnd={onDragEnd}
    >
      <div className="flex gap-3 overflow-x-auto pb-4">
        {COLUMNS.map(col => (
          <Column key={col.id} column={col} apps={byStatus[col.id]} />
        ))}
      </div>
      <DragOverlay>
        {activeApp && <ApplicationCard app={activeApp} dragging />}
      </DragOverlay>
    </DndContext>
  );
}

function Column({ column, apps }: { column: typeof COLUMNS[number]; apps: TrackerApp[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  return (
    <div className="flex min-w-[280px] flex-shrink-0 flex-col">
      <div className={cn(
        'mb-2 flex items-center justify-between rounded-md border-l-4 bg-muted/40 px-3 py-1.5',
        column.tone,
      )}>
        <span className="text-sm font-semibold">{column.label}</span>
        <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
          {apps.length}
        </span>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          'flex flex-1 flex-col gap-2 rounded-lg p-1.5 transition-colors',
          isOver ? 'bg-muted/60' : 'bg-transparent',
        )}
      >
        <SortableContext items={apps.map(a => a.id)} strategy={verticalListSortingStrategy}>
          {apps.map(app => <SortableCard key={app.id} app={app} />)}
        </SortableContext>
        {apps.length === 0 && (
          <div className="flex h-20 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
            Drop here
          </div>
        )}
      </div>
    </div>
  );
}

function SortableCard({ app }: { app: TrackerApp }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: app.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(isDragging && 'opacity-30')}
      {...attributes}
      {...listeners}
    >
      <ApplicationCard app={app} />
    </div>
  );
}
