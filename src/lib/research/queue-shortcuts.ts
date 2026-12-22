export type QueueShortcutAction = "help" | "clear" | "next" | "prev" | "open" | "retry" | "start" | "stop";

export type QueueShortcutInput = {
  key: string;
  modifier?: boolean;
  composing?: boolean;
  repeat?: boolean;
  editing?: boolean;
  overlayOpen?: boolean;
  nativeActivator?: boolean;
};

export type QueueShortcutContext = {
  hasRows?: boolean;
  canClear?: boolean;
  canOpen?: boolean;
  canRetry?: boolean;
  canStart?: boolean;
  canStop?: boolean;
};

/** Maps a key press to a queue action, or null when the key is not a shortcut or its action is unavailable. */
export function resolveQueueShortcut(input: QueueShortcutInput, context: QueueShortcutContext): QueueShortcutAction | null {
  if (input.modifier || input.composing || input.editing || input.overlayOpen) return null;

  if (input.key === "?") return "help";

  if (input.key === "Escape") return !input.repeat && context.canClear ? "clear" : null;

  if (input.key === "j" || input.key === "J" || input.key === "ArrowDown") return context.hasRows ? "next" : null;
  if (input.key === "k" || input.key === "K" || input.key === "ArrowUp") return context.hasRows ? "prev" : null;

  if (input.repeat) return null;

  if (input.key === "Enter") return context.canOpen && !input.nativeActivator ? "open" : null;

  switch (input.key.length === 1 ? input.key.toLowerCase() : "") {
    case "o":
      return context.canOpen ? "open" : null;
    case "r":
      return context.canRetry ? "retry" : null;
    case "s":
      return context.canStart ? "start" : null;
    case "x":
      return context.canStop ? "stop" : null;
    default:
      return null;
  }
}
