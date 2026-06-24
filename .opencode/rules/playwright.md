---
name: use-playwright-mcp
description: Use when automating, testing, or debugging web applications in a browser context.
alwaysApply: true
---

# Playwright MCP Usage Rule

## When to Use

- Automating browser interactions (navigation, clicking, typing, form filling)
- Taking screenshots or accessibility snapshots of web pages
- Debugging frontend issues by inspecting page state, DOM, or network traffic
- End-to-end testing workflows against a running web application
- Verifying UI rendering, layout, or responsive behavior
- Capturing console messages or network requests for diagnosis
- File uploads, drag-and-drop, or keyboard-driven interactions

## Required Workflow

1. Navigate to the target URL via `playwright_browser_navigate` before any interaction.
2. Use `playwright_browser_snapshot` for page inspection — prefer accessibility snapshots over screenshots for element identification and interaction planning.
3. Use `playwright_browser_take_screenshot` only when visual rendering verification is needed.
4. Use `playwright_browser_click`, `playwright_browser_type`, or `playwright_browser_fill_form` for user interactions.
5. Use `playwright_browser_console_messages` for diagnosing JS errors or warnings.
6. Use `playwright_browser_network_requests` for diagnosing API call issues or missing resources.
7. Use `playwright_browser_evaluate` for extracting runtime state or executing diagnostic JS.

## Forbidden Alternatives

- **NEVER** use `curl` or `webfetch` for testing page behavior when Playwright MCP is available — the browser context matters.
- **NEVER** manually describe what a page looks like when a screenshot or snapshot can be taken.
- **NEVER** guess at element selectors when `playwright_browser_snapshot` can provide exact references.
- **NEVER** use shell-based browser automation (e.g., `xdotool`) when Playwright MCP tools exist.

## Fallback Policy

If Playwright MCP is unavailable or the browser fails to launch, fall back to `webfetch` for static page content and explicitly state that interactive testing could not be performed. Note that `webfetch` cannot verify JavaScript behavior, dynamic rendering, or user interactions.
