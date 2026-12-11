# DoKirana Website Rules (API & Resource Discipline)

Follow these rules on all future updates to `DoKirana-website-`:

1. **No Unneeded Persistent WebSockets or Polling Loops**
   - Keep storefront, menu/product browsing, forms, and informational pages pure on-demand REST HTTP requests.
   - Never initialize persistent Socket.IO connections or `setInterval` backend polling loops on public landing/browse pages; only subscribe to order-specific events during an active customer checkout/tracking flow and clean up immediately on completion or unmount.

2. **Cache & Lightweight Requests**
   - Avoid duplicate API calls on re-renders (`useEffect` dependency hygiene) and clean up listeners/timers on unmount so the Cloud Run backend is not hit with redundant traffic.
