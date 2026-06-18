---
name: Admin dashboard hooks violation
description: React Rules of Hooks violation causing white page crash in admin dashboard
---

## Rule
Never call React hooks (useQuery, useMutation, useState, etc.) after conditional early returns in a component.

**Why:** React requires hooks to be called in the exact same order on every render. When `useListTenants`, `useGetTenantStats`, `useUpdateTenantStatus` were placed after `if (!isAdmin) return <AdminLogin/>`, React detected a hook count mismatch between renders → silent white page crash.

**How to apply:** Split components: one shell component handles auth state + early returns with only auth hooks, a separate inner component (e.g. `AdminDashboard`) holds all data-fetching hooks and renders unconditionally once mounted.
