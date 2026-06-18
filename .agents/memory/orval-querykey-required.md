---
name: Orval queryKey requirement
description: Generated conditional query hooks require queryKey even when only enabled is passed, or TS2741 fires.
---

When using Orval-generated hooks that accept `options.query`, passing only `{ enabled: boolean }` causes TS2741 because `UseQueryOptions` marks `queryKey` as required in the generated type signature.

**The rule:** Always include `queryKey` when passing any query options to Orval hooks.

```ts
// WRONG — TS2741
useListBuildingRooms(id, { query: { enabled: !!building } });

// CORRECT
useListBuildingRooms(id, {
  query: {
    queryKey: getListBuildingRoomsQueryKey(id),
    enabled: !!building,
  },
});
```

**Why:** Orval generates `UseQueryOptions<..., readonly unknown[]>` which does not mark `queryKey` as optional, unlike upstream TanStack Query's `queryOptions` helper.

**How to apply:** Any time a generated hook is called with conditional `enabled`, also pass the matching `get*QueryKey(...)` helper alongside it.
