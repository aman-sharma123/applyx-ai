# AI boundary and evaluation

## Provider boundary

Product code depends on `AiService` and `StructuredTextModel`, not a vendor SDK. `VercelAiStructuredTextModel` is the Vercel AI SDK adapter and accepts an injected `LanguageModel`; a provider package can be added when the provider and its data terms are selected. There is no configured model or key yet.

Job-match prompts live in versioned files under `src/server/ai/prompts`. The current prompt is `job-match.v1`. Output uses a strict Zod schema. A result marked supported or partially supported must include resume quotes; every quote must be found in the supplied source text. The output contains requirement evidence and next steps, not an opaque aggregate score.

Inputs are bounded before generation. Prompt text treats resumes and job descriptions as untrusted data and grants the model no tools. AI results and prompts must not be logged.

## Synthetic evaluation

`src/server/ai/evaluation` contains a synthetic resume/job case and a reusable evaluation runner. The report measures expected requirement coverage, expected status accuracy, and literal resume-evidence grounding. The Vitest suite runs the harness with a deterministic fixture model, so CI does not require a provider key or send personal data.

This validates the harness and output contract; it is not a claim about the quality of a live model. Once a provider is chosen, connect its model to `ApplyxAiService`, run the same synthetic cases against it, and set acceptance thresholds before enabling user documents.
