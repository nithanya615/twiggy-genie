# Twiggy Genie — 3-Minute Demo Walkthrough

1. **Login & Profile (0:00 – 0:25)**
   - Open `http://localhost:3000`. Note the full-bleed chili poster backdrop and Twiggy Genie mascot.
   - Click **Fill Demo** (`demo@twiggy.app` / `TwiggyDemo2026!`) and sign in.
   - Open the **Profile** modal to show the active city (`Bengaluru`), diet (`VEG`), saved allergens (`peanut`), and default budget (`₹500`).

2. **Safe Discovery in English & Hinglish (0:25 – 0:55)**
   - Click the prompt chip: *"Find Jain dinner under ₹400 within 40 minutes"*.
   - Expand the **Tool Call Trace** card to show real `get_profile` and `search_restaurants` calls with millisecond durations and redacted parameters.
   - Highlight the 3 real dish cards returned with Jain badges, ETAs, ratings, and favorite toggles.

3. **Order Intent & Signature Order Passport (0:55 – 1:30)**
   - Ask: *"Order a Jain Moong Dal Khichdi Bowl"*.
   - Show that Genie adds the item and calls `preview_order` — **never placing the order automatically**.
   - Walk through the **Genie Order Passport**: Diet check, alias-normalized Allergen check, Budget check, Kitchen & ETA, Single-use Confirmation ID, High-Value gate, and cross-contamination notice.

4. **Confirm Checkout & Live Order Tracking (1:30 – 2:00)**
   - Click **Confirm & Pay** → simulated UPI checkout → **Authorize & Place Order**.
   - Navigate to `/orders` to show the live SSE progress bar, lifecycle event ledger, Cancel button, and **Need Help** support ticket submission.

5. **Admin Dispatch Console (2:00 – 2:25)**
   - Open `/admin` and sign in with `admin@twiggy.app` / `TwiggyAdmin2026!`.
   - Show live DB metrics, toggle the **Auto-Simulator**, manually advance the order stage, and respond to a customer support ticket.

6. **Guardrails: Allergen Block & High-Value Gate (2:25 – 2:45)**
   - Open **Explore**, view a dish containing `peanut`, and show it is deterministically blocked by the saved profile.
   - Add > ₹2,000 of dishes to demonstrate the mandatory **High-Value Order Confirmation** checkbox in the checkout modal.

7. **Remote MCP & Automated Evaluations (2:45 – 3:00)**
   - Click **MCP** in the header to show the `/mcp` endpoint, bearer token copy, and OAuth 2.1 + PKCE S256 discovery routes.
   - Show terminal outputs of `npm run test:local` and `npm run eval:local`.
