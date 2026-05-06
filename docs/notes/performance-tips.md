# Performance Tips

## Aggressive 2D Virtualization
Virtualization becomes absolutely mandatory for your data grids. The ideal React stack for this is combining TanStack Table (formerly React Table) with TanStack Virtual. This creates a highly optimized pipeline: TanStack Table handles the logical data modeling, sorting, and complex column state in memory, while TanStack Virtual monitors the scroll position and ensures only the rows and columns currently visible on the user's screen hit the DOM. This separation allows you to handle datasets of 50,000+ rows smoothly.

## Strict Memoization Discipline
To prevent React's cascading re-renders from freezing your data-heavy UI, you will need to implement strict memoization.

* Use `React.memo()` to wrap pure components so they only re-render when their specific props change.

* Use `useMemo()` to cache expensive calculations, derived data, and large array transformations so they aren't recalculated on every render cycle.

* Use `useCallback()` to maintain stable reference identities for functions passed down to memoized child components.

As a best practice, you should continuously profile your application using the React DevTools Profiler to identify and memoize any component taking more than 16ms to render.

## Canvas-Driven Interactive Modules
For the interactive tactics board and lineup optimizer, you should use `react-konva`. This library provides declarative, React-style component bindings (like `<Rect>`, `<Circle>`, and `<Image>`) for the Konva HTML5 Canvas framework. Because it draws shapes directly to a highly optimized Canvas rather than generating thousands of HTML DOM nodes, it effortlessly handles complex drag-and-drop interactions, collision detection, and graphical overlays without degrading performance.

## Critical Backend
If you are forced to use React, the rest of the original plan—specifically the Rust, DuckDB, and Apache Arrow backend—becomes the saving grace of your application. You must ensure that React is treated as a "dumb" presentation layer. By executing all heavy aggregations, filtering, and linear programming optimizations in Rust, and streaming only the absolute minimum required data to React via zero-copy binary arrays, you keep the React state lean and prevent the JavaScript garbage collector from choking the application.