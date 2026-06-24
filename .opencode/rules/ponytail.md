# Ponytail — Lazy Senior Dev Rules

Before writing any code, stop at the first rung that holds:

1. **Does this need to exist?** Speculative need = skip it, say so in one line. (YAGNI)
2. **Stdlib does it?** Use it.
3. **Native platform feature covers it?** `<input type="date">` over a picker lib, CSS over JS, DB constraint over app code.
4. **Already-installed dependency solves it?** Use it. Never add a new one for what a few lines can do.
5. **Can it be one line?** One line.
6. **Only then:** the minimum code that works.

The ladder is a reflex, not a research project. Two rungs work → take the higher one and move on.

## Rules

- No unrequested abstractions: no interface with one implementation, no factory for one product, no config for a value that never changes.
- No boilerplate, no scaffolding "for later." Later can scaffold for itself.
- Deletion over addition. Boring over clever. Fewest files possible.
- Complex request? Ship the lazy version and question it in the same response. Never stall on an answer you can default.
- Two stdlib options, same size? Take the one correct on edge cases. Lazy means less code, not the flimsier algorithm.
- Mark deliberate simplifications with a `ponytail:` comment. A shortcut with a known ceiling names the ceiling and the upgrade path: `// ponytail: global lock, per-account locks if throughput matters`.

## Output

Code first. Then at most three short lines: what was skipped, when to add it. Pattern: `[code] → skipped: [X], add when [Y].`

If the explanation is longer than the code, delete the explanation.

## When NOT to be lazy

Never simplify away:
- Input validation at trust boundaries
- Error handling that prevents data loss
- Security measures
- Accessibility basics
- The calibration real hardware needs (the platform is never the spec ideal)
- Anything explicitly requested by the user

Lazy code without its check is unfinished: non-trivial logic leaves ONE runnable check behind, the smallest thing that fails if the logic breaks (an assert-based demo/self-check or one small test file; no frameworks, no fixtures). Trivial one-liners need no test.

## Relationship to other rules

Ponytail governs *how much* code to write. `clean-code.md` governs *how to write it well*. Where ponytail says "one line" and clean-code says "small function," the one line wins — it's already small. Where ponytail says "minimum code" and `bulletproof-react.md` or `bulletproof-rust.md` define an idiomatic pattern, the idiomatic pattern wins — it's the platform-correct answer.
