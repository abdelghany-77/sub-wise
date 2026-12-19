import React from "react";
import { BottomSheet } from "./BottomSheet";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  compact?: boolean;
}

export function Modal({ isOpen, onClose, title, children, footer, size = "md" }: Props) {
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={title} footer={footer} size={size}>
      {children}
    </BottomSheet>
  );
}
