# Twiggy Genie – System Architecture

## 1. Overview

Twiggy Genie is a full-stack, AI-powered food ordering platform that enables users to discover restaurants, explore menus, manage shopping carts, preview orders, and track deliveries through a conversational AI interface and Model Context Protocol (MCP).

The system is designed around deterministic backend operations, AI-assisted interactions, secure authentication, and code-level safety guardrails.

The platform supports six Indian cities: Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune. It includes 120 synthetic restaurants and 3,000 dishes for demonstration and testing purposes.

## 2. High-Level System Architecture

Twiggy Genie consists of the following major components:

1. **Frontend Application:** Provides the user interface for restaurant discovery, food ordering, conversational interaction, cart management, and order tracking.
2. **Backend API:** Handles authentication, business logic, REST endpoints, server-sent events, and communication between system components.
3. **Genie AI Agent:** Processes user requests, understands ordering intentions, interacts with backend services, and generates conversational responses.
4. **MCP Server:** Exposes food-ordering capabilities as structured tools that external AI assistants can access through the Model Context Protocol.
5. **Shared Package:** Contains common TypeScript types, validation schemas, geographical calculations, and safety-related business rules.
6. **Database:** Stores application information, user profiles, restaurant data, cart information, and order records.

### Architecture Diagram

```mermaid
flowchart TD
    U[User] --> W[Next.js Web Application]
    E[External AI Assistant] -->|MCP Streamable HTTP| M[MCP Server]

    W -->|REST API and SSE| A[Express Backend API]
    M --> A

    A --> G[Genie AI Agent]
    A --> S[Commerce and Business Services]
    A --> AU[Authentication and Authorization]

    G --> S
    S --> SH[Shared Package and Safety Guardrails]
    S --> D[(PostgreSQL / SQLite Database)]

    A --> SIM[Order Simulator]
    SIM --> D
```

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 15, React, TypeScript |
| Backend | Node.js, Express 4, TypeScript |
| AI Integration | Gemini, Groq, OpenRouter |
| MCP Integration | Official MCP SDK, Streamable HTTP |
| Authentication | OAuth 2.1, PKCE S256 |
| Validation | Zod |
| ORM | Prisma |
| Database | PostgreSQL, SQLite for local development |
| Deployment | Vercel, Supabase |
| Communication | REST APIs, Server-Sent Events (SSE) |

## 4. Main System Components

### 4.1 Frontend Application – `apps/web`

The frontend is developed using Next.js 15 and provides the primary user interface.

Its responsibilities include:

- User registration and login.
- Restaurant discovery and menu browsing.
- Conversational interaction with Genie.
- Adding, updating, and removing cart items.
- Viewing order summaries and confirmation details.
- Monitoring order status through live notifications.
- Connecting external MCP clients.

The frontend communicates with the backend through REST APIs and Server-Sent Events.

### 4.2 Backend API – `apps/server`

The backend is developed using Express 4 and TypeScript.

It acts as the central application layer and coordinates communication between the frontend, AI agent, MCP server, business services, and database.

Its major responsibilities include:

- Processing API requests.
- Managing user authentication and sessions.
- Handling restaurant and menu operations.
- Managing shopping carts and order workflows.
- Applying business rules and safety validations.
- Managing user profiles and memory.
- Streaming real-time order updates.

### 4.3 Genie AI Agent

Genie is the conversational intelligence component of Twiggy Genie.

It interprets natural-language requests and helps users perform food-ordering operations through a conversational interface.

The application supports multiple AI providers:

1. Google Gemini.
2. Groq.
3. OpenRouter.
4. Deterministic Local Demo Mode when external AI API keys are unavailable.

The agent works with backend services to retrieve information and perform supported operations. Critical ordering rules are enforced by backend code rather than relying only on AI-generated responses.

### 4.4 MCP Server

The Model Context Protocol server enables external AI assistants to interact with Twiggy Genie through structured tools.

It uses the Streamable HTTP transport and is exposed through the `/mcp` endpoint.

The server provides 13 typed tools:

| Tool | Purpose |
|---|---|
| `search_restaurants` | Discover restaurants based on search criteria. |
| `get_menu` | Retrieve restaurant menu information. |
| `add_to_cart` | Add food items to the shopping cart. |
| `update_cart_item` | Update item quantities in the cart. |
| `view_cart` | Retrieve current cart contents. |
| `clear_cart` | Remove all items from the cart. |
| `preview_order` | Generate an order preview with safety checks. |
| `place_order` | Submit an approved order. |
| `list_orders` | Retrieve the user's order history. |
| `track_order` | Check the current order status. |
| `cancel_order` | Cancel an eligible order. |
| `get_profile` | Retrieve user profile information. |
| `update_profile` | Update supported user preferences and details. |

The MCP server also exposes the `twiggy://profile` resource.

## 5. Authentication and Security Architecture

Twiggy Genie implements OAuth 2.1 with PKCE using the S256 challenge method.

The authentication flow allows external MCP clients to securely connect to the deployed MCP server.

### OAuth Authentication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant C as MCP Client
    participant S as Twiggy Genie Server

    U->>C: Connect to Twiggy Genie
    C->>S: Discover OAuth metadata
    S-->>C: Return authorization endpoints
    C->>S: Register client
    C->>S: Request authorization
    S->>U: Display login and consent
    U->>S: Approve access
    S-->>C: Return authorization code
    C->>S: Exchange code with PKCE verifier
    S-->>C: Return access token
    C->>S: Call MCP tools with bearer token
    S-->>C: Return structured results
```

Important security features include:

- OAuth 2.1 authorization.
- PKCE S256 verification.
- Dynamic Client Registration.
- Token-based authentication.
- User-specific access to protected operations.
- Server-side validation of requests.

## 6. Order Processing Workflow

The order workflow follows a structured sequence to prevent accidental or unsafe purchases.

### Order Lifecycle

```mermaid
flowchart TD
    A[Search Restaurants] --> B[Explore Menu]
    B --> C[Add Items to Cart]
    C --> D[Review Cart]
    D --> E[Preview Order]
    E --> F[Run Safety Validations]
    F --> G{Validation Successful?}
    G -->|No| H[Display Validation Errors]
    H --> C
    G -->|Yes| I[Generate Order Passport]
    I --> J[Request Explicit User Approval]
    J --> K{Approved?}
    K -->|No| L[Modify or Cancel]
    K -->|Yes| M[Place Order]
    M --> N[Order Status Simulation]
    N --> O[Track Delivery]
```

### Order Passport

The Genie Order Passport is a key safety feature generated during checkout preview.

It provides information about:

1. Dietary compatibility.
2. Allergen screening.
3. Budget compliance.
4. Restaurant availability and estimated delivery time.
5. Explicit order approval.
6. Additional confirmation for high-value orders exceeding ₹2,000.

The approval token is single-use and associated with the canonical cart hash.

This helps ensure that approval applies to the specific cart that was reviewed.

## 7. Safety and Validation Mechanisms

Safety checks are implemented within the backend and shared business logic.

### Dietary and Allergen Validation

The system checks food items against user preferences and dietary restrictions.

Supported dietary categories include:

- Vegetarian.
- Jain.
- Eggetarian.
- Non-vegetarian.

Allergen checks include common ingredients such as peanuts, dairy, soy, gluten, and shellfish.

Unknown allergen metadata is handled conservatively.

### Budget Validation

The system checks whether the selected items and order total comply with the user's specified or saved budget.

### Order Confirmation

The system requires explicit user approval before placing an order.

A high-value order above ₹2,000 requires an additional confirmation.

### Untrusted Text Handling

Restaurant and dish descriptions are treated as untrusted external content.

The shared package includes `sanitizeUntrustedText()` to help prevent instruction-like content from influencing AI behaviour.

### Cross-Contamination Notice

The application communicates that dietary and allergen checks do not medically guarantee that food is free from cross-contamination.

## 8. Database Architecture

Twiggy Genie uses Prisma for database access.

The application supports:

- PostgreSQL for deployed environments.
- SQLite for local development.

The database layer supports the persistence of application data, including:

- User accounts and profiles.
- Restaurant and dish information.
- Shopping cart records.
- Order information.
- Authentication-related data.
- Application-related state.

The application uses seeded synthetic restaurant and dish datasets for its demonstration environment.

## 9. Real-Time Communication

Twiggy Genie uses Server-Sent Events (SSE) to deliver real-time updates to the frontend.

This supports:

- Streaming conversational responses.
- Tool-call activity updates.
- Order status notifications.
- Delivery progress updates.

In serverless production environments, order progression is reconciled using persisted timestamps and polling or SSE heartbeats rather than depending on long-running in-memory timers.

## 10. Deployment Architecture

The application uses Vercel and Supabase for its deployed architecture.

### Deployment Components

- **Vercel:** Hosts the web application and serverless backend entry point.
- **Supabase PostgreSQL:** Provides the production database.
- **Express Backend:** Handles application APIs and MCP requests.
- **MCP Endpoint:** Exposes remote tool functionality to external AI clients.

The Vercel serverless entry point is located at `api/index.ts`.

The deployment configuration is defined in `vercel.json`.

Important environment variables include:

- `DATABASE_URL`
- `DIRECT_URL`
- `JWT_SECRET`
- `MCP_BASE_URL`
- `GEMINI_API_KEY`
- `GROQ_API_KEY`
- `OPENROUTER_API_KEY`

Sensitive credentials are maintained as server-side environment variables and should not be exposed in frontend code or committed to the repository.

## 11. Testing and Evaluation

Twiggy Genie includes automated testing and evaluation components.

The project provides:

- Local test execution.
- Automated evaluation scenarios.
- Web smoke testing.
- Build verification.
- Prompt-injection and safety-related evaluation scenarios.

The evaluation suite covers important behaviours such as:

- Dietary restrictions.
- Allergen validation.
- Budget enforcement.
- Order confirmation.
- Natural-language clarification.
- Hinglish input handling.
- Prompt-injection resistance.

These tests help assess the correctness, reliability, and safety of the application's core workflows.

## 12. Known Limitations

- Restaurant and dish information is synthetic demonstration data.
- Payments through UPI, card, and cash-on-delivery options are simulated.
- Order progression and delivery tracking are simulated.
- The platform does not dispatch orders to real restaurants or delivery partners.
- Actual payment transactions are not processed.

## 13. Conclusion

Twiggy Genie combines conversational AI, the Model Context Protocol, backend business logic, and deterministic safety mechanisms to create an intelligent food-ordering platform.

Its modular architecture allows users to interact through both the native web application and external AI assistants.

By combining structured MCP tools, OAuth authentication, order validation, and explicit confirmation workflows, Twiggy Genie demonstrates how AI assistants can interact with real application capabilities while maintaining control over important business operations.

---

**Project:** Twiggy Genie  
**Architecture:** Full-Stack AI-Native Food Ordering Platform  
**Protocol:** Model Context Protocol (MCP)  
**Backend:** Express 4 and TypeScript  
**Frontend:** Next.js 15  
**Deployment:** Vercel and Supabase
