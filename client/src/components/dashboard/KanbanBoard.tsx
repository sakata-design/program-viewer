import React, { useMemo, useState, useCallback, useRef } from "react";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { createPortal } from "react-dom";
import { KanbanColumn } from "./KanbanColumn";
import { KanbanCardOverlay } from "./KanbanCard";
import {
  KANBAN_COLUMNS,
  type KanbanItemData,
  type KanbanStatus,
} from "@shared/types";

interface KanbanBoardProps {
  items: KanbanItemData[];
  onStatusChange: (
    itemIds: number[],
    status: KanbanStatus,
    sortOrders: { id: number; sortOrder: number }[]
  ) => Promise<boolean>;
  onCardClick: (item: KanbanItemData) => void;
  readOnly?: boolean;
  columnMaxHeightClass?: string;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  items,
  onStatusChange,
  onCardClick,
  readOnly = false,
  columnMaxHeightClass,
}) => {
  const [activeItem, setActiveItem] = useState<KanbanItemData | null>(null);
  const [localItems, setLocalItems] = useState<KanbanItemData[]>(items);
  const dragStartItemsRef = useRef<KanbanItemData[] | null>(null);

  // Sync when items prop changes
  React.useEffect(() => {
    setLocalItems(items);
  }, [items]);

  const columns = useMemo(() => {
    const grouped: Record<KanbanStatus, KanbanItemData[]> = {
      not_started: [],
      in_progress: [],
      completed: [],
    };
    localItems.forEach(item => {
      grouped[item.status]?.push(item);
    });
    // Sort by sortOrder within each column
    Object.values(grouped).forEach(col =>
      col.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    );
    return grouped;
  }, [localItems]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const findColumn = useCallback(
    (id: string | number): KanbanStatus | null => {
      // Check if id is a column id
      if (KANBAN_COLUMNS.some(c => c.id === id)) return id as KanbanStatus;
      // Find item's column
      const item = localItems.find(i => i.id === id);
      return item?.status ?? null;
    },
    [localItems]
  );

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      dragStartItemsRef.current = localItems;
      const item = localItems.find(i => i.id === event.active.id);
      if (item) setActiveItem(item);
    },
    [localItems]
  );

  const handleDragCancel = useCallback(() => {
    setActiveItem(null);
    setLocalItems(dragStartItemsRef.current ?? items);
    dragStartItemsRef.current = null;
  }, [items]);

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event;
      if (!over) return;

      const activeCol = findColumn(active.id);
      const overCol = findColumn(over.id);

      if (!activeCol || !overCol || activeCol === overCol) return;

      setLocalItems(prev =>
        prev.map(item =>
          item.id === active.id ? { ...item, status: overCol } : item
        )
      );
    },
    [findColumn]
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveItem(null);

      if (!over) {
        setLocalItems(dragStartItemsRef.current ?? items);
        dragStartItemsRef.current = null;
        return;
      }

      const targetCol = findColumn(over.id);
      if (!targetCol) {
        setLocalItems(dragStartItemsRef.current ?? items);
        dragStartItemsRef.current = null;
        return;
      }
      const updated = localItems.map(item =>
        item.id === active.id ? { ...item, status: targetCol } : item
      );

      const colItems = updated
        .filter(i => i.status === targetCol)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

      const activeIdx = colItems.findIndex(i => i.id === active.id);
      const overIdx = colItems.findIndex(i => i.id === over.id);
      if (activeIdx !== -1 && overIdx !== -1 && activeIdx !== overIdx) {
        const [moved] = colItems.splice(activeIdx, 1);
        colItems.splice(overIdx, 0, moved);
      }

      const sortOrders = colItems.map((item, idx) => ({
        id: item.id,
        sortOrder: idx,
      }));
      const sortMap = new Map(sortOrders.map(s => [s.id, s.sortOrder]));
      const nextItems = updated.map(item => ({
        ...item,
        sortOrder: sortMap.has(item.id)
          ? sortMap.get(item.id)!
          : item.sortOrder,
      }));

      setLocalItems(nextItems);

      onStatusChange([active.id as number], targetCol, sortOrders)
        .then(success => {
          if (!success) {
            setLocalItems(dragStartItemsRef.current ?? items);
          }
          dragStartItemsRef.current = null;
        })
        .catch(() => {
          setLocalItems(dragStartItemsRef.current ?? items);
          dragStartItemsRef.current = null;
        });
    },
    [findColumn, onStatusChange, localItems, items]
  );

  if (readOnly) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {KANBAN_COLUMNS.map(col => (
          <KanbanColumn
            key={col.id}
            id={col.id}
            title={col.title}
            items={columns[col.id]}
            onCardClick={onCardClick}
            maxHeightClass={columnMaxHeightClass}
          />
        ))}
      </div>
    );
  }

  const dragOverlay = (
    <DragOverlay>
      {activeItem ? <KanbanCardOverlay item={activeItem} /> : null}
    </DragOverlay>
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragCancel={handleDragCancel}
      onDragEnd={handleDragEnd}
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {KANBAN_COLUMNS.map(col => (
          <KanbanColumn
            key={col.id}
            id={col.id}
            title={col.title}
            items={columns[col.id]}
            onCardClick={onCardClick}
            maxHeightClass={columnMaxHeightClass}
          />
        ))}
      </div>

      {typeof document !== "undefined"
        ? createPortal(dragOverlay, document.body)
        : dragOverlay}
    </DndContext>
  );
};
