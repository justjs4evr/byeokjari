"use client";
import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="btn btn-ink btn-sm">
      <Printer size={15} /> 인쇄
    </button>
  );
}
