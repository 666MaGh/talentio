# UI Robustness

Layout fails with extreme data, delayed content or a narrow viewport.

**Phase order** `break-ui` → `fix-layout-shift`. Load one source at a time for the question in scope.

Create safe synthetic fixtures for long localized labels, negative/large/missing values, empty and large lists, network failure and delayed media. Use `mobile-native` for mobile web, `ux-heuristics` for recovery. Record minimal reproducing state. Recheck before/after at affected widths, zoom and repeated input. Apply fixes only when authorized.

Use the [shared protocol](../references/execution-protocol.md) for mode, evidence, verification and handoff.
