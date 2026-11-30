# Tools per stage (proposal)

Status: **approved on 2026-11-30 with changes** (JSON wireframes, soft warnings). `?` marks an optional parameter. "Team" means the saved text must come from the
students' own chat messages. "Companion" means the model wrote it, and the panel always labels it that way.

## One neutral definition

```json
{
  "name": "save_value",
  "stages": ["define"],
  "description": "Save one value the team named, with who gets it.",
  "parameters": {
    "type": "object",
    "additionalProperties": false,
    "properties": {
      "value": { "type": "string", "maxLength": 200 },
      "stakeholder": { "type": "string", "maxLength": 200 },
      "priority": { "type": "integer", "minimum": 1, "maximum": 12 },
      "data_link": { "type": "string", "maxLength": 300 },
      "replaces_id": { "type": "string" }
    },
    "required": ["value", "stakeholder", "priority"]
  }
}
```

Each adapter converts this to Gemini's or OpenAI's format. The server validates against the same definition, so it
does not depend on either provider enforcing it.

## What the server checks on every call

1. **Stage:** the tool belongs to the project's current stage. The stage comes from the database, never the model.
2. **Shape:** required fields, types, allowed values, lengths, and no unknown fields.
3. **Source:** for team items, enough of the words appear in the students' recent messages. Brief text, pasted text,
   "write it for me" requests and companion messages do not count. This is a word-matching check, not proof: it can
   refuse a faithful rewording.
4. **References:** every id exists in this project.
5. **Limits:** per-turn caps (below) and a cap on calls and saved items.

Text checks (solution words, vague feedback) are not rejections: the item is saved with a warning that the panel and
the state block show.

A rejected call saves nothing, is logged with a reason and a `tool_rejected` event, and is not shown to students.
The server creates all ids and records the author, time and brief version. The brief itself has **no tool**: only
the team edits it, through the form. A separate "read the brief" tool is not needed because the brief is short
enough to be in every request.

## All stages

| Tool | Parameters | Saves | Server rules |
|---|---|---|---|
| `suggest_stage_transition` | `to` (stage), `reason` | A pending suggestion. The team confirms; only then does the stage change, with history and brief version | Next stage only, with exit rules met. In Test: an earlier stage, after at least one saved feedback item |
| `flag_shortcut_request` | `kind`: persona, empathy_map, problem, ideas, rating, prototype, test_plan, report, other | Counter and research event | — |

Going back from other stages stays a button the team uses.

## Empathy (Inquiry facilitator)

| Tool | Parameters | Saves | Server rules |
|---|---|---|---|
| `record_evidence` | `source`: interviews, observations, data | Where the information comes from | A student message names it. A qualifying brief records it without this tool |
| `save_persona` | `content` | Persona | Team wrote 30+ own words in one recent message |
| `save_empathy_item` | `section`: says, thinks, does, feels, pain, gain; `text`; `basis`: quote, observation, data, assumption; `replaces_id?` | One empathy map item | Team. With no recorded source, it is stored as `assumption` |
| `save_stakeholder` (also in Define) | `name`, `relation`: primary_user, customer, affected, decision_maker; `note?`; `replaces_id?` | One stakeholder | Team |
| `save_user_context` | `aspect`: social_cultural, socioeconomic, technology_use, adoption_barrier; `text`; `basis`; `replaces_id?` | One context fact | Team; same `basis` rule |
| `save_journey_step` | `position` (1–20), `action`, `pain?`, `replaces_id?` | One step of today's user journey | Team |

## Define (Value mapper)

| Tool | Parameters | Saves | Server rules |
|---|---|---|---|
| `save_value` | `value`, `stakeholder`, `priority` (1–12), `data_link?`, `replaces_id?` | One entry in the value map | Team. Without `data_link`, shown as "not linked to data" |
| `save_problem` | `hmw`, `main_value`, `stakeholder` | Problem statement | Team's own "how might we" sentence, 8+ words. **Soft warning** (saved anyway) if it names a solution (app, system, website, bot, screen, in Hebrew, Arabic and English): the companion asks about it and a `text_warning` event is logged |

## Ideate, divergent (Creative brainstorming partner)

| Tool | Parameters | Saves | Server rules |
|---|---|---|---|
| `save_idea` | `text`, `author`: team, companion; `builds_on_id?`, `value_id?` | One idea | Team ideas: Team rule. Companion ideas: only after a team idea in the same message, at most 2 per turn |

No rating or critique tool exists in this stage, so criticism cannot be saved.

## Ideate, convergent (Reality checker)

| Tool | Parameters | Saves | Server rules |
|---|---|---|---|
| `save_idea_rating` | `idea_id`; `desirability`, `feasibility`, `viability`, `innovation`, `complexity` (low, medium, high) | The team's rating. **The idea matrix and the DFV table are drawn from these** | Team stated all five levels and named the idea. The companion never rates |
| `save_critique` | `idea_id`, `criterion`: desirability, feasibility, viability, innovation, complexity, user_need; `concern` | Companion's challenge to one idea | Companion. Only for an idea the team rated in an earlier turn; 1 per turn; never changes a rating |
| `save_chosen_idea` | `idea_id`, `justification` | Chosen idea | Team, with a 20+ word reason |

## Prototype (Technical facilitator)

| Tool | Parameters | Saves | Server rules |
|---|---|---|---|
| `save_prototype_plan` | `description`, `users`, `task`, `test_goal`, `success_signal`, `tool_choice?` | What will be built and tested | Team. **Required before the next two companion tools** (from an earlier turn) |
| `save_alternative` | `title`, `description`, `tradeoff`, `status`: considering, chosen, rejected; `reason?`; `replaces_id?` | One design alternative | Team |
| `save_prototype_note` | `kind`: decision, constraint, risk; `text` | Prototype note | Team |
| `render_wireframe` (also in Test) | `title`, `spec` (JSON, see [wireframe-contract.md](wireframe-contract.md)), `change_note` | A new low-detail wireframe version | Companion. 1 per turn; the spec is validated against the component schema (unknown components and fields are refused; no HTML or code). In Test: only after an accepted change. Team edits to labels and order are saved as new versions through the app, not through a tool |
| `save_simulated_reaction` | `stakeholder`, `design_decision`, `reaction`, `check_question` | A reaction labelled **simulation** | Companion. Stakeholder is saved or in the brief; 2 per turn. Never counts as evidence or test feedback |

Suggesting prototyping tools happens in the chat; the team's choice is saved in `tool_choice`.

## Test (Interactive validator)

| Tool | Parameters | Saves | Server rules |
|---|---|---|---|
| `save_test_question` | `question`, `stakeholder`, `observe?` | An interview question | Team |
| `save_test_feedback` | `stakeholder`, `feedback`, `kind`: quote, observed_behaviour; `wireframe_id?` | Feedback from a real person, as the team reports it | Team. **Soft warning** (saved anyway) if very short or vague ("It's fine"): the companion digs deeper and a `text_warning` event is logged. The server cannot verify that the meeting happened |
| `suggest_prototype_change` | `feedback_id`, `change` | A proposed change | Companion. Must point to saved feedback; 2 per turn |
| `save_change_decision` | `feedback_id`, `change`, `decision`: accepted, rejected, modified; `reason`; `proposal_id?` | The team's decision (on its own change or a proposal) | Team |

## Rules for leaving a stage

Every forward move also needs 2 answered questions and the team's confirmation.

| Leaving | Needs | Change |
|---|---|---|
| Empathy | Persona and a source (chat or qualifying brief) | The brief is new. Map, stakeholders, context and journey are not required |
| Define | Problem and a value with a stakeholder | Same |
| Ideate, divergent | 8+ ideas, at least half from the team | Same |
| Ideate, convergent | 3+ rated ideas and a justified choice | Same |
| Prototype | A saved plan, plus a wireframe or, for something that is not a screen, a saved decision note | New |
| Test | No next stage. A return needs saved feedback | New |
