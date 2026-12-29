# Source architecture

## Route layer

`app/` contains Expo Router layouts and route entry points only. Keep route files
thin: compose feature screens and shared layout, and leave domain operations to
their owning feature or service.

## Shared modules

- `components/common`, `cards`, `forms`, and `navigation` contain reusable,
  business-agnostic UI.
- `theme/` owns shared colors, spacing, radii, and typography tokens.
- `hooks/` contains reusable cross-feature React hooks.
- `services/` contains infrastructure integrations and external boundaries.
- `database/` owns SQLite setup, migrations, and repositories; local data is the
  source of truth for offline-first workflows.
- `store/` contains app-wide Zustand state only. Prefer feature-local state for
  state that does not need to be shared.
- `types/` contains shared domain and infrastructure contracts.
- `utils/` contains small, side-effect-free helpers.

## Feature modules

Each directory under `features/` owns its screens, domain types, components,
hooks, and data access adapters. Keep dependencies flowing from route files into
features and from features into shared modules; shared modules must not import
from a feature. Add implementation only as each product module is started.

Reserved modules: `auth`, `dashboard`, `sales`, `products`, `inventory`,
`suppliers`, `purchases`, `customers`, `reports`, `expenses`, `settings`, and
`sync`.

## Import convention

Use the existing `@/` alias for imports rooted at `src/`. Avoid barrel exports
for feature internals; expose only deliberate public APIs from a feature.
