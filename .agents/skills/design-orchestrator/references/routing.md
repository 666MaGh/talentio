# Routing

Choose by user goal, scope and mandate. Interpret the request in its own language. Use the smallest matching entry. A named workflow can be used directly. Entries describe starting points, not a list of skills to preload. Skip a phase when its question has already been answered by prior evidence.

| Intent key | When to use | Entry |
|---|---|---|
| audit-existing-experience | The user wants findings across an existing experience, or preservation constraints dominate and editing authority is unclear. | [UX/UI Audit](../workflows/ux-ui-audit.md) |
| polish-existing-ui | Targeted improvement of hierarchy, typography and visual consistency. | [Visual Polish](../workflows/visual-polish.md) |
| prioritize-dashboard | Competing charts, weak data hierarchy or a hard-to-scan dashboard. | [Dashboard Optimization](../workflows/dashboard-optimization.md) |
| improve-feedback | A component, game HUD or flow has unclear states, feedback or affordances. | [Interaction Design](../workflows/interaction-design.md) |
| clarify-landing | An existing public page needs clearer messaging, CTA hierarchy or less visual noise. | [Landing Page Optimization](../workflows/landing-page-optimization.md) |
| improve-mobile | The request concerns a mobile experience across flows or device conventions. | [Mobile App Experience](../workflows/mobile-app-experience.md) |
| simplify-task | Onboarding friction, competing next steps or unnecessary complexity around a user task. | [Product Simplification](../workflows/product-simplification.md) |
| measure-iteration | A team wants repeatable, evidence-led improvement using existing feedback or behavioral data. | [Continuous Improvement](../workflows/continuous-improvement.md) |
| distinctive-identity | The user explicitly requests a distinctive or premium design direction. | [Premium Design](../workflows/premium-design.md) |
| review-implementation | Independent assessment of an implementation or recent design change. | [Final Design Review](../workflows/final-design-review.md) |
| improve-motion | Motion quality, timing or coordination is the central problem. | [Motion Design](../workflows/motion-design.md) |
| stress-ui | Layout fails with extreme data, delayed content or a narrow viewport. | [UI Robustness](../workflows/ui-robustness.md) |
| compare-alternatives | The user requests different design solutions before committing. | [Design Exploration](../workflows/design-exploration.md) |
| remember-preference | The user supplies a lasting design preference or asks to record a project decision. | [Design Learning](../workflows/design-learning.md) |
| repair-transition | One existing web transition jumps or fails on interruption | `animate` |
| discover-motion | Identify missing functional motion opportunities | `find-animation-opportunities` |
| adjust-spacing | Narrow spacing/alignment question in a single component | `refactoring-ui` |
| new-website | New marketing site or landing page | `create-website` |
| new-app | New software product | `create-app` |
| improve-site-wide | Site-wide improvement journey with implementation/planning mandate | `improve-website` |
| improve-app-wide | Comprehensive product improvement journey | `improve-app` |
| grow-traffic | Growth program for an existing site | `grow-website` |
| grow-engagement | Sustained app growth or retention program | `grow-app` |
| diagnose-retention | A focused retention or activation diagnosis | `improve-retention` |
| optimize-funnel | Measured conversion problem at a funnel step | `conversion-optimization` |
| improve-codebase | Explicit quality journey for the implementation codebase | `improve-code-quality` |
| choose-engineering-skill | User wants help choosing an Emil engineering method | `ask-emil` |

When a single known specialty answers the question, load it directly. The [registry](skill-registry.json) identifies pinned owners and journey phase IDs. Use the installed sources map to locate just the chosen ID. For uncertain design-engineering selection, use the upstream ask-emil router once. Preserve explicit user invocation constraints. Do not replay a journey inside a local workflow. After its current phase, add only missing project checks and respect its evidence/approval stop points.

A read-only audit takes precedence over a journey that writes a plan. Learning modifies only approved project decisions. Combine routes only when the second answers a distinct question, passing findings forward.
