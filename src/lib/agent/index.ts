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
export { ARTIFACT_STAGE, applyArtifactCalls, type ArtifactEffects } from "./apply-artifacts";
export { applyCompanionCalls, type CompanionOutcome } from "./apply-companion";
export {
  RENDER_WIREFRAME_DECLARATION,
  SIMULATE_STAKEHOLDER_DECLARATION,
  validateRenderWireframe,
  validateSimulation,
  type CompanionToolCall,
} from "./prototype-tools";
export { validateTestArtifactCall, type TestArtifactCall } from "./artifact-tool-test";
export {
  ARTIFACT_TYPES,
  MAX_SENTENCE_CHARS,
  MAX_SHORT_CHARS,
  MAX_VALUE_PRIORITY,
  UPDATE_ARTIFACT_DECLARATION,
  validateArtifactCall,
  type ArtifactCall,
  type ArtifactCallType,
} from "./artifact-tool";
