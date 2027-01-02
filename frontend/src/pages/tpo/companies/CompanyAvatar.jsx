import React from "react";
import { getCompanyInitials, getCompanyTone } from "../../../utils/companyAvatar";

const SIZE_CLASSES = {
  sm: {
    box: "w-9 h-9 rounded-md",
    text: "text-[13px] tracking-[0.04em]",
    compactText: "text-[11px] tracking-[0.02em]",
  },
  md: {
    box: "w-11 h-11 rounded-lg",
    text: "text-[16px] tracking-[0.04em]",
    compactText: "text-[12.5px] tracking-[0.03em]",
  },
  lg: {
    box: "w-12 h-12 rounded-lg",
    text: "text-[18px] tracking-[0.04em]",
    compactText: "text-[13.5px] tracking-[0.03em]",
  },
};

export default function CompanyAvatar({ name = "", size = "md", className = "" }) {
  const initials = getCompanyInitials(name);
  const tone = getCompanyTone(name);
  const sizing = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const textClass = initials.length >= 3 ? sizing.compactText : sizing.text;

  return (
    <div
      aria-hidden="true"
      className={`shrink-0 flex items-center justify-center font-monogram font-bold leading-none select-none ring-1 ring-inset ring-white/15 ${sizing.box} ${textClass} ${tone} ${className}`}
    >
      {initials}
    </div>
  );
}
