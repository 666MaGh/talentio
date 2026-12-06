# Browser and device verification

Use the project's existing Playwright, E2E, simulator or equivalent setup. Capture comparable before/after screenshots of the rendered surface with the same route, fixture, viewport, font state and theme. Inspect the pixels as well as the DOM. Record the command, device, widths, observed result and evidence location.

For responsive web, start from 320, 390, 768, 1024 and 1440 CSS pixels and select widths appropriate to scope. Check primary task completion with pointer and keyboard, visible focus, touch targets, links, overflow, clipping, overlap and layout shifts. Exercise supported hover, focus, disabled, expanded/collapsed, loading, empty, error, success, light/dark and reduced-motion states. Inspect console and failed network requests. Try realistic long labels, delayed content or repeated input where relevant. Compare motion and performance traces under equivalent conditions.

For native apps use a matching simulator or device, including platform navigation and input. For games verify HUD, menus and feedback during representative play. If the interface cannot run, identify the unavailable check and status NOT VERIFIED. Record static checks separately.
