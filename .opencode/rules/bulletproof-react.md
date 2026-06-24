---
name: bulletproof-react
description: Rules for building production-ready React applications in a Tauri context.
alwaysApply: false
---

# Bulletproof React

## Project Structure & Imports

### RULE 1: Use this directory layout

```
src
├── app/           App.tsx, main.tsx, provider.tsx
├── assets/        images, fonts
├── components/    shared UI components
├── config/        env vars, global constants
├── features/      feature-based modules
├── hooks/         shared custom hooks
├── lib/           preconfigured wrappers (tauri IPC, query client)
├── stores/        global Zustand stores
├── testing/       test utilities and mocks
├── types/         shared types
└── utils/         shared utility functions
```

### RULE 2: Each feature folder follows this structure

```
src/features/[feature-name]/
├── api/          Tauri command wrappers + query hooks
├── components/   feature-scoped .tsx files
├── hooks/        feature-scoped custom hooks
├── stores/       feature-scoped Zustand stores
├── types/        feature-scoped types
└── utils/        feature-scoped utilities
```

Only include folders a feature actually needs.

### RULE 3: Imports flow unidirectionally — shared → features → app

- `src/components/`, `src/hooks/`, `src/lib/`, `src/types/`, `src/utils/` can be imported by anyone
- `src/features/[x]/` can import from shared, NOT from `src/features/[y]/`
- `src/app/` can import from features and shared

**Never import across feature directories.** Compose features at the app level.

This is enforced by `eslint-plugin-boundaries` in `eslint.config.js`: features may only import shared modules or themselves.

### RULE 4: No barrel files

Do not create `index.ts` files that re-export other modules. Import files directly.

```typescript
// CORRECT
import { listDirectory } from '$features/files/api/list-directory';

// WRONG — barrel file
import { listDirectory } from '$features/files/api';
```

### RULE 5: Use path aliases — never relative imports beyond `../`

`tsconfig.json` and `vite.config.ts` must configure:
- `$lib/*` → `src/lib/*`
- `$features/*` → `src/features/*`

```typescript
// CORRECT
import { invokeCommand } from '$lib/tauri';

// WRONG
import { invokeCommand } from '../../../lib/tauri';
```

Relative imports are acceptable only for same-directory siblings (`./list-directory`) or one level up within the same feature.

### RULE 6: File and folder naming

Enforced by `eslint-plugin-check-file`:

- Folders: `kebab-case` (`src/features/file-manager/`)
- React components: `PascalCase.tsx` (`FileTree.tsx`)
- TypeScript modules: `kebab-case.ts` (`list-directory.ts`)
- Custom hooks: `kebab-case.ts` prefixed with `use` (`use-file-tree.ts`)
- Test files: `kebab-case.test.tsx` (`file-tree.test.tsx`)

### RULE 7: Extract components — no nested rendering functions

Every distinct UI unit gets its own `.tsx` file. Do not define rendering functions inside a component.

```tsx
// CORRECT
import { Items } from './Items';

function Component() {
  return (
    <div>
      <Items />
    </div>
  );
}

// WRONG
function Component() {
  function renderItems() {
    return <ul>...</ul>;
  }
  return <div>{renderItems()}</div>;
}
```

### RULE 8: Max 8 props per component — use children or composition for flexibility

```tsx
// CORRECT: composition via children
<Layout
  sidebar={<FileManager />}
  main={<Editor />}
/>

// WRONG: too many props
<Layout
  sidebarTitle="Files"
  sidebarItems={items}
  mainTitle="Editor"
  mainContent={content}
  footerText="Ready"
  onSidebarClick={handleClick}
  onMainChange={handleChange}
  onFooterAction={handleAction}
/>
```

---

## API & State

### RULE 9: All Tauri IPC goes through `$lib/tauri.ts` — never call invoke() directly

```typescript
// src/lib/tauri.ts
import { invoke } from '@tauri-apps/api/core';

export async function invokeCommand<TResponse, TPayload = Record<string, unknown>>(
  command: string,
  payload?: TPayload,
): Promise<TResponse> {
  return invoke<TResponse>(command, payload);
}
```

```typescript
// CORRECT
import { invokeCommand } from '$lib/tauri';
await invokeCommand<FileListResult>('files_list_directory', { path });

// WRONG
import { invoke } from '@tauri-apps/api/core';
await invoke('files_list_directory', { path });
```

### RULE 10: One API file per Tauri command — typed function + query hook

```typescript
// src/features/files/api/list-directory.ts
import { invokeCommand } from '$lib/tauri';
import type { FileListResult } from '../types';

export async function listDirectory(path: string): Promise<FileListResult> {
  return invokeCommand<FileListResult>('files_list_directory', { path });
}
```

```typescript
// src/features/files/api/list-directory.query.ts
import { useQuery } from '@tanstack/react-query';
import { listDirectory } from './list-directory';

export function useDirectoryQuery(path: string) {
  return useQuery({
    queryKey: ['files', 'directory', path],
    queryFn: () => listDirectory(path),
  });
}
```

### RULE 11: Use TanStack Query for all data that comes from the Rust backend

Server cache state (data from Tauri IPC) must use `@tanstack/react-query`, not Zustand or component state. Zustand is for client-only state (UI state, view state, form state).

```typescript
// CORRECT — server data via TanStack Query
const { data, isLoading } = useDirectoryQuery(path);

// WRONG — server data in Zustand
const useFileStore = create((set) => ({
  files: [],
  fetchFiles: async (path) => {
    const result = await listDirectory(path);
    set({ files: result });
  },
}));
```

### RULE 12: Component state uses React hooks — useState, useReducer, useMemo

```tsx
// Simple independent state
const [isOpen, setIsOpen] = useState(false);

// Complex state with multiple related updates
const [state, dispatch] = useReducer(reducer, initialState);

// Derived values
const filteredItems = useMemo(() => items.filter(filterFn), [items, filterFn]);
```

Do not use Zustand for component-local state. Zustand is for state shared across multiple components.

### RULE 13: Shared app state uses Zustand stores in `src/stores/`

```typescript
// src/stores/app-state.ts
import { create } from 'zustand';

interface AppState {
  currentView: string;
  isLoading: boolean;
  error: string | null;
  setCurrentView: (view: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useAppState = create<AppState>((set) => ({
  currentView: 'files',
  isLoading: false,
  error: null,
  setCurrentView: (view) => set({ currentView: view }),
  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),
}));
```

Keep state as close as possible to where it's used. Do not globalize state that only one feature needs.

### RULE 14: Desktop routing uses a view state store — no router library

```typescript
// src/stores/app-state.ts
export const useAppState = create<AppState>((set) => ({
  currentView: 'files',
  setCurrentView: (view) => set({ currentView: view }),
}));
```

```tsx
// src/app/App.tsx
function App() {
  const currentView = useAppState((s) => s.currentView);

  return (
    <>
      {currentView === 'files' && <FileManager />}
      {currentView === 'editor' && <Editor />}
      {currentView === 'chat' && <ChatPanel />}
    </>
  );
}
```

Add a router only when URL-based navigation becomes a requirement.

---

## Error Handling & Security

### RULE 15: Centralize error handling in `invokeCommand`

```typescript
// src/lib/tauri.ts
export async function invokeCommand<TResponse>(
  command: string,
  payload?: unknown,
): Promise<TResponse> {
  try {
    return await invoke<TResponse>(command, payload);
  } catch (error) {
    handleApiError(error);  // toast, log, etc.
    throw error;
  }
}
```

### RULE 16: Wrap each feature section in an ErrorBoundary

```tsx
import { ErrorBoundary } from 'react-error-boundary';

function App() {
  return (
    <>
      <ErrorBoundary fallback={<p>File manager crashed</p>}>
        <FileManager />
      </ErrorBoundary>
      <ErrorBoundary fallback={<p>Editor crashed</p>}>
        <Editor />
      </ErrorBoundary>
    </>
  );
}
```

Use multiple error boundaries — not one for the entire app. This isolates failures to the affected section.

### RULE 17: Sanitize all user content before dangerouslySetInnerHTML

```tsx
// WRONG
<div dangerouslySetInnerHTML={{ __html: userContent }} />

// CORRECT
import DOMPurify from 'dompurify';
<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(userContent) }} />
```

### RULE 18: CSP in tauri.conf.json must restrict to `'self'`

```json
{
  "security": {
    "csp": "default-src 'self'",
    "dangerousDisableAssetCspModification": false
  }
}
```

---

## Testing & Performance

### RULE 19: Unit tests — Vitest + @testing-library/react

```typescript
import { render, screen } from '@testing-library/react';
import { FileRow } from './FileRow';

test('renders file name', () => {
  render(<FileRow name="readme.md" />);
  expect(screen.getByText('readme.md')).toBeTruthy();
});
```

Test behavior, not implementation details. Prefer `screen.getByText` over `container.querySelector`.

### RULE 20: Mock Tauri invoke in test setup

```typescript
// src/testing/mocks/tauri.ts
import { vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));
```

Configure in `vitest.config.ts`:

```typescript
export default defineConfig({
  test: {
    setupFiles: ['./src/testing/mocks/tauri.ts'],
  },
});
```

### RULE 21: E2E tests — Playwright

Target the running Tauri app or the web build. Write tests against user-visible elements, not internals.

### RULE 22: Lazy-load heavy components with React.lazy

```tsx
import { lazy, Suspense } from 'react';

const Canvas = lazy(() => import('./Canvas'));

function App() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <Canvas />
    </Suspense>
  );
}
```

Use for components that are not needed on initial render (e.g., the chat panel, the markdown preview).

### RULE 23: Use Tailwind CSS for styling — no runtime CSS-in-JS

```tsx
// CORRECT — Tailwind utility classes
<div className="flex items-center gap-2 p-4 bg-white/10 rounded-lg backdrop-blur-sm">
  <span className="text-sm font-medium text-gray-700">{name}</span>
</div>

// WRONG — runtime CSS-in-JS
const StyledDiv = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem;
`;
```

Never use styled-components, Emotion, or similar runtime CSS libraries. Tailwind generates styles at build time — zero runtime cost.
