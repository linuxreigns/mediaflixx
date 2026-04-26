"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Profile } from "@/lib/types";

interface ProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: Profile | null;
  onSave: (name: string, isKids: boolean) => void;
  onDelete?: () => void;
}

export function ProfileDialog({
  open,
  onOpenChange,
  profile,
  onSave,
  onDelete,
}: ProfileDialogProps) {
  const [name, setName] = useState(() => profile?.name ?? "");
  const [isKids, setIsKids] = useState(() => profile?.is_kids ?? false);

  const handleSave = () => {
    if (name.trim()) {
      onSave(name.trim(), isKids);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {profile ? "Edit Profile" : "Add Profile"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter profile name"
              className="bg-input border-border"
              maxLength={20}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label htmlFor="kids">Kids Profile</Label>
              <p className="text-sm text-muted-foreground">
                Only show content rated for children
              </p>
            </div>
            <Switch
              id="kids"
              checked={isKids}
              onCheckedChange={setIsKids}
            />
          </div>
        </div>

        <DialogFooter className="flex gap-2 sm:gap-0">
          {profile && onDelete && (
            <Button
              variant="destructive"
              onClick={onDelete}
              className="mr-auto"
            >
              Delete Profile
            </Button>
          )}
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!name.trim()}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
