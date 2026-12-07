"use client";

import { type ReactNode, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { RenameCategoryDialog } from "@/features/settings/components/dialogs/rename-category-dialog";
import { cn } from "@/lib/utils";

type ManagerCardProps = {
  label: string;
  description: string;
  icon: ReactNode;
  items: string[];
  value: string;
  onValueChange: (value: string) => void;
  onAdd: () => void;
  onDelete: (value: string) => void;
  allowRename?: boolean;
};

export function ManagerCard({
  label,
  description,
  icon,
  items,
  value,
  onValueChange,
  onAdd,
  onDelete,
  allowRename = false,
}: ManagerCardProps) {
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState("");
  const [actionItem, setActionItem] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startCoords = useRef<{ x: number; y: number } | null>(null);

  const clearLongPress = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startCoords.current = null;
  };

  const handlePointerDown = (item: string, e: React.PointerEvent) => {
    startCoords.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    timerRef.current = setTimeout(() => {
      setActionItem(item);
      setConfirmDelete(false);
      clearLongPress();
    }, 450);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!startCoords.current) return;
    const dx = Math.abs(e.clientX - startCoords.current.x);
    const dy = Math.abs(e.clientY - startCoords.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  };

  return (
    <>
      <div className="rounded-[28px] sm:rounded-[32px] border-3 sm:border-4 border-[#0f172a] bg-white p-4 sm:p-6 shadow-neo">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-soft)] p-3 shadow-neo-sm flex-shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-black text-[#0f172a]">
              {label}
            </h3>
            <p className="text-xs text-[#0f172a]/70">{description}</p>
          </div>
        </div>
        <div className="mt-4 sm:mt-5 flex gap-2.5 sm:gap-3">
          <Input
            value={value}
            onChange={(event) => onValueChange(event.target.value)}
            placeholder={`Add ${label.slice(0, -1)}`}
            className="rounded-2xl border-2 border-[#0f172a] bg-white px-4 py-3 font-semibold shadow-neo-sm"
          />
          <Button
            type="button"
            onClick={onAdd}
            className="btn-neo rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-primary)] text-[var(--accent-contrast)] px-4 py-3 font-black uppercase shadow-neo-sm"
          >
            Add
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {items.map((item) => (
            <button
              key={item}
              type="button"
              onPointerDown={(e) => handlePointerDown(item, e)}
              onPointerMove={handlePointerMove}
              onPointerUp={clearLongPress}
              onPointerLeave={clearLongPress}
              onPointerCancel={clearLongPress}
              onContextMenu={(e) => e.preventDefault()}
              className="inline-flex items-center rounded-2xl border-2 border-[#0f172a] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs sm:text-sm font-bold uppercase text-[var(--accent-text-dark)] shadow-neo-sm select-none transition active:scale-95"
            >
              {item}
            </button>
          ))}
          {!items.length && (
            <p className="text-xs font-semibold uppercase text-[#0f172a]/40">
              No items yet.
            </p>
          )}
        </div>
      </div>

      {/* Long-press Action Sheet (text-only, no icons) */}
      <Sheet
        open={Boolean(actionItem)}
        onOpenChange={(open) => {
          if (!open) {
            setActionItem(null);
            setConfirmDelete(false);
          }
        }}
      >
        <SheetContent
          side="bottom"
          className="rounded-t-[40px] border-4 border-[#0f172a] bg-[var(--accent-subtle)] shadow-neo-lg flex flex-col"
        >
          {actionItem && !confirmDelete && (
            <div className="flex flex-col gap-4 pb-6 pt-2">
              <SheetHeader className="text-left">
                <p className="text-[11px] font-bold uppercase text-[#0f172a]/60">
                  {label}
                </p>
                <SheetTitle className="text-2xl font-black uppercase text-[#0f172a]">
                  {actionItem}
                </SheetTitle>
              </SheetHeader>

              <div className="grid grid-cols-2 gap-3 pt-1">
                {allowRename && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = actionItem;
                      setActionItem(null);
                      setSelectedItem(target);
                      setRenameDialogOpen(true);
                    }}
                    className="btn-neo rounded-2xl border-2 border-[#0f172a] bg-white py-4 text-sm font-black uppercase text-[#0f172a] shadow-neo-sm hover:bg-[var(--accent-soft)] transition"
                  >
                    Rename
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (allowRename) {
                      setConfirmDelete(true);
                    } else {
                      const target = actionItem;
                      setActionItem(null);
                      onDelete(target);
                    }
                  }}
                  className={cn(
                    "btn-neo rounded-2xl border-2 border-[#0f172a] bg-red-50 py-4 text-sm font-black uppercase text-red-600 shadow-neo-sm hover:bg-red-100 transition",
                    !allowRename && "col-span-2",
                  )}
                >
                  Delete
                </button>
              </div>
            </div>
          )}

          {actionItem && confirmDelete && (
            <div className="flex flex-col gap-4 pb-6 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="self-start text-xs font-bold uppercase text-[#0f172a]/60 hover:text-[#0f172a]"
              >
                ← Back
              </button>
              <SheetTitle className="text-2xl font-black text-[#0f172a]">
                Delete {actionItem}?
              </SheetTitle>
              <p className="text-sm text-[#0f172a]/70">
                Are you sure you want to remove <strong>{actionItem}</strong>{" "}
                from {label.toLowerCase()}?
              </p>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-2xl border-2 border-[#0f172a] bg-white py-4 font-black uppercase text-[#0f172a]"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    const target = actionItem;
                    setActionItem(null);
                    setConfirmDelete(false);
                    onDelete(target);
                  }}
                  className="rounded-2xl border-2 border-[#0f172a] bg-red-600 py-4 font-black uppercase text-white shadow-neo-sm hover:bg-red-700"
                >
                  Delete
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <RenameCategoryDialog
        open={renameDialogOpen}
        onOpenChange={setRenameDialogOpen}
        oldName={selectedItem}
      />
    </>
  );
}
