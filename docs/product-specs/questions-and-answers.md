# Questions and Answers

The Q&A feature lets a visitor submit one question without an account or contact
details. An editor must answer and moderate it before it becomes public. The list
and the form are on `/vodic`, below the [guides](guides.md).

## Submission

- The public form accepts only question text. It does not request a name, email,
  account, or attachment.
- One sentence beside the form says that no name or email is needed and that a
  question becomes public only with its answer. The list of answers carries no
  notes about sending.
- On a phone the form opens over the whole screen, and the send button stays
  above the on-screen keyboard. A wider screen without room for the form beside
  the answers opens it as a panel at the bottom.
- A question must contain 5 to 1,000 characters after normalization.
- The server verifies the signed honeypot and the Q&A-specific per-IP rate
  limit before storing a valid question.
- A successful submission creates an unanswered, visible-by-default moderation
  row and redirects to the thank-you page with status `303`.
- Validation and rate-limit failures keep an actionable form state. The mobile
  sheet reopens when a submitted form needs correction.

## Moderation

- Unanswered questions appear oldest first so the longest-waiting question is
  handled first.
- An answer must contain 5 to 5,000 characters.
- Saving an answer records a fresh `answeredAt` timestamp. Editing an answer is
  supported and refreshes that timestamp.
- Only answered questions can be hidden. An unanswered question cannot be
  toggled hidden.
- Editors may delete questions. Missing ids return not found instead of silently
  succeeding.

## Public visibility

A question is public only when it has both an answer and `isHidden = false`.
That same condition applies to lists, detail pages, related questions, home
preview, structured data, and sitemap entries.

Public questions sort by latest answer and then id. The list shows 10 at a time
through progressive "Učitaj još" links. A non-public or unknown detail id
returns not found and must not leak the stored question or answer.

Answer lists use native disclosures. Visitors can open an answer with a pointer
or keyboard and follow its detail link before JavaScript loads. Opening another
answer closes the previous one in the same list on browsers that support grouped
disclosures. Hydration preserves an answer the visitor already opened.

## Acceptance evidence

- `tests/unit/qa/qa-schema.test.ts` owns input limits.
- Q&A integration tests own submission, moderation, pagination, visibility, and
  detail-route contracts.
- `tests/e2e/qa.spec.ts` owns the rendered desktop and mobile visitor/editor
  workflows.
- `tests/e2e/seo.spec.ts` owns public metadata and structured-data behavior.
- `tests/e2e/server-rendering.spec.ts` owns reading without JavaScript and delayed
  hydration.
