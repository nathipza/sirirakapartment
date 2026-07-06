---
name: Admin tab scroll-to-top
description: Switching admin tabs must scroll the page to top, or short-content tabs appear blank when user was scrolled down on a longer tab.
---

## Rule

Add `useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [tab])` to the admin dashboard component whenever tab state changes.

**Why:** The tenants tab has a long list (200+ rows), users scroll down. Clicking a shorter tab (income-expense, settings) keeps the scroll position so users see blank whitespace. They report "nothing appears" without realizing they need to scroll up. This is confusing and appears as a bug.

**How to apply:** Any React component with a tab state (`useState`) that controls which section is visible — add the scroll effect immediately after the `useState` declaration.

## Also discovered in same session

- `<SelectItem value="">` (empty string value) throws a Radix UI runtime error in production: "A <Select.Item /> must have a value prop that is not an empty string." This crashes the component silently in production (no error boundary = blank page).
- Fix: Use a sentinel like `value="_all"` and convert in `onValueChange`: `onValueChange={(v) => setState(v === "_all" ? "" : v)}` and `value={state || "_all"}`.
- This does NOT show up in TypeScript checks or dev mode — only crashes in production builds.
