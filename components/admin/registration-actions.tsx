"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { ReactNode, useState } from "react";
import { toast } from "sonner";

export type RegistrationStatus = "pending" | "verified" | "rejected";

interface RegistrationActionsProps<TFields extends object> {
  title: string;
  fields: TFields;
  onSave: (fields: TFields) => Promise<unknown>;
  onDelete: () => Promise<unknown>;
}

function fieldLabel(key: string) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (character) => character.toUpperCase());
}

function Details({ value }: { value: unknown }): ReactNode {
  if (value === undefined || value === null || value === "") {
    return <span className="text-gray-500">Not provided</span>;
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" && /^https?:\/\//i.test(value)) {
    return (
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-cyan-300 underline"
      >
        {value}
      </a>
    );
  }
  if (Array.isArray(value)) {
    return value.length ? (
      <div className="space-y-3">
        {value.map((item, index) => (
          <div
            key={index}
            className="rounded border border-white/10 bg-white/[0.03] p-3"
          >
            <Details value={item} />
          </div>
        ))}
      </div>
    ) : (
      <span className="text-gray-500">None</span>
    );
  }
  if (typeof value === "object") {
    const entries = Object.entries(value);
    return entries.length ? (
      <dl className="grid gap-3 sm:grid-cols-2">
        {entries.map(([key, entry]) => (
          <div key={key} className="min-w-0">
            <dt className="text-xs text-gray-500">{fieldLabel(key)}</dt>
            <dd className="mt-1 break-words text-sm text-gray-200">
              <Details value={entry} />
            </dd>
          </div>
        ))}
      </dl>
    ) : (
      <span className="text-gray-500">None</span>
    );
  }
  return <span className="break-words">{String(value)}</span>;
}

function initialValue(value: unknown): string | boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "object" && value !== null) {
    return JSON.stringify(value, null, 2);
  }
  return value === undefined || value === null ? "" : String(value);
}

export function RegistrationActions<TFields extends object>({
  title,
  fields,
  onSave,
  onDelete,
}: RegistrationActionsProps<TFields>) {
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [busy, setBusy] = useState(false);

  const openEditor = () => {
    setValues(
      Object.fromEntries(
        Object.entries(fields).map(([key, value]) => [key, initialValue(value)])
      )
    );
    setEditOpen(true);
  };

  const save = async () => {
    try {
      setBusy(true);
      const updates = Object.fromEntries(
        Object.entries(fields).map(([key, originalValue]) => {
          const value = values[key] ?? "";
          if (typeof originalValue === "boolean") {
            return [key, value === true];
          }
          if (typeof originalValue === "object" && originalValue !== null) {
            if (typeof value !== "string") {
              throw new Error(`${fieldLabel(key)} must be valid JSON.`);
            }
            return [key, JSON.parse(value)];
          }
          return [key, value];
        })
      );

      await onSave(Object.assign({}, fields, updates));
      setEditOpen(false);
      toast.success("Registration updated.");
    } catch (error) {
      console.error("Failed to update registration:", error);
      toast.error(
        error instanceof Error ? error.message : "Could not update registration."
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    try {
      setBusy(true);
      await onDelete();
      setDeleteOpen(false);
      toast.success("Registration permanently deleted.");
    } catch (error) {
      console.error("Failed to delete registration:", error);
      toast.error("Could not delete registration.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => setViewOpen(true)}
          aria-label={`View ${title} registration`}
          title="View all fields"
        >
          <Eye className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={openEditor}
          aria-label={`Edit ${title} registration`}
          title="Edit fields"
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="border-red-500/30 text-red-400"
          onClick={() => setDeleteOpen(true)}
          aria-label={`Delete ${title} registration`}
          title="Delete registration"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto border-white/15 bg-black text-white">
          <DialogHeader>
            <DialogTitle>{title} — Registration Details</DialogTitle>
            <DialogDescription className="text-gray-400">
              All fields submitted with this registration.
            </DialogDescription>
          </DialogHeader>
          <dl className="grid gap-4 sm:grid-cols-2">
            {Object.entries(fields).map(([key, value]) => (
              <div
                key={key}
                className="min-w-0 rounded border border-white/10 p-3"
              >
                <dt className="mb-2 text-xs font-medium text-gray-400">
                  {fieldLabel(key)}
                </dt>
                <dd className="break-words text-sm text-white">
                  <Details value={value} />
                </dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto border-white/15 bg-black text-white">
          <DialogHeader>
            <DialogTitle>Edit {title} Registration</DialogTitle>
            <DialogDescription className="text-gray-400">
              Edit any field. For roster fields, keep the value as valid JSON.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            {Object.entries(fields).map(([key, originalValue]) => {
              const value = values[key] ?? "";
              const id = `registration-edit-${key}`;
              return (
                <div className="min-w-0 space-y-2" key={key}>
                  <Label htmlFor={id} className="text-gray-300">
                    {fieldLabel(key)}
                  </Label>
                  {typeof originalValue === "boolean" ? (
                    <select
                      id={id}
                      value={value === true ? "true" : "false"}
                      onChange={(event) =>
                        setValues((current) => ({
                          ...current,
                          [key]: event.target.value === "true",
                        }))
                      }
                      className="h-9 w-full rounded-md border border-white/15 bg-gray-900 px-3 text-white"
                    >
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  ) : typeof originalValue === "object" &&
                    originalValue !== null ? (
                    <Textarea
                      id={id}
                      value={typeof value === "string" ? value : ""}
                      onChange={(event) =>
                        setValues((current) => ({
                          ...current,
                          [key]: event.target.value,
                        }))
                      }
                      className="min-h-32 border-white/15 bg-gray-900 font-mono text-xs text-white"
                      spellCheck={false}
                    />
                  ) : (
                    <Input
                      id={id}
                      value={typeof value === "string" ? value : ""}
                      onChange={(event) =>
                        setValues((current) => ({
                          ...current,
                          [key]: event.target.value,
                        }))
                      }
                      className="border-white/15 bg-gray-900 text-white"
                    />
                  )}
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button
              type="button"
              onClick={save}
              disabled={busy}
              className="bg-green-700 text-white hover:bg-green-600"
            >
              {busy ? "Saving..." : "Save changes"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="border-red-500/30 bg-black text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Permanently delete registration?</DialogTitle>
            <DialogDescription className="text-gray-300">
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={remove}
              disabled={busy}
              className="bg-red-700 text-white hover:bg-red-600"
            >
              {busy ? "Deleting..." : "Delete permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
