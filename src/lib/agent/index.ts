// The companion's tools: declarations, validation, application.
export {
  applyToolCalls,
  type AppliedTools,
  type IgnoredToolCall,
  type ToolContext,
  type ToolEffects,
  type ToolState,
} from "./apply";
export {
  MAX_ARTIFACT_CHARS,
  MAX_REASON_CHARS,
  SHORTCUT_KINDS,
  TOOL_DECLARATIONS,
  validateToolCall,
  type ShortcutKind,
  type ToolCallCheck,
  type ValidToolCall,
} from "./tools";
