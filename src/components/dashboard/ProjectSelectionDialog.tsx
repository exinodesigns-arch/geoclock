
"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useState } from "react";

type Worksite = {
  name: string;
  latitude: number;
  longitude: number;
  radius: number;
};

type ProjectSelectionDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  worksites: Worksite[];
  onProjectSelect: (worksiteName: string) => void;
};

export function ProjectSelectionDialog({
  isOpen,
  onOpenChange,
  worksites,
  onProjectSelect,
}: ProjectSelectionDialogProps) {
  const [selectedWorksite, setSelectedWorksite] = useState<string | null>(null);

  const handleSelect = () => {
    if (selectedWorksite) {
      onProjectSelect(selectedWorksite);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Select Worksite</DialogTitle>
          <DialogDescription>
            Choose the project you are clocking in/out for.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <Select onValueChange={setSelectedWorksite}>
            <SelectTrigger>
              <SelectValue placeholder="Select a project..." />
            </SelectTrigger>
            <SelectContent>
              {worksites.map((site) => (
                <SelectItem key={site.name} value={site.name}>
                  {site.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            onClick={handleSelect}
            disabled={!selectedWorksite}
            className="w-full"
          >
            Confirm
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
