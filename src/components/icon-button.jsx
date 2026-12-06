import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useCopy } from "@/components/toast";

// Icon-only button with an accessible name and a tooltip.
export function IconButton({ label, children, side = "top", ...props }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={6}>{label}</TooltipContent>
    </Tooltip>
  );
}

export function CopyButton({ text, label = "Copy link", toastLabel, ...props }) {
  const copy = useCopy();
  const [copied, setCopied] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = async () => {
    if (!(await copy(text, toastLabel))) return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };

  return (
    <IconButton label={copied ? "Copied" : label} onClick={onClick} {...props}>
      {copied ? <Check className="text-success" /> : <Copy />}
    </IconButton>
  );
}
