import type { DiagramType } from './mermaid'

export type ExampleCategory = 'Software development' | 'Networking' | 'Project planning'

export interface Example {
  id: string
  title: string
  description: string
  category: ExampleCategory
  type: DiagramType
  code: string
}

export const EXAMPLES: Example[] = [
  {
    id: 'ci-pipeline',
    title: 'CI pipeline',
    description: 'Commit to production, with the failing paths made explicit.',
    category: 'Software development',
    type: 'flowchart',
    code: `%% Continuous integration — from commit to production
flowchart TD
    A[Push to main] --> B{Build and typecheck}
    B -- pass --> C[Unit tests]
    B -- fail --> X[Notify author]
    C --> D{All checks green?}
    D -- yes --> E[Build container image]
    D -- no --> X
    E --> F[Deploy to staging]
    F --> G[Smoke tests]
    G -- pass --> H[Release to production]
    G -- fail --> I[Rollback]
    X --> A
`,
  },
  {
    id: 'api-auth',
    title: 'API authentication',
    description: 'Token exchange between app, auth service and resource API.',
    category: 'Software development',
    type: 'sequence',
    code: `sequenceDiagram
    autonumber
    actor User
    participant App as Web app
    participant Auth as Auth service
    participant API as Resource API

    User->>App: Sign in
    App->>Auth: POST /token (email, password)
    Auth-->>App: access + refresh token
    App->>API: GET /me with Bearer access token
    API->>Auth: Verify token signature
    Auth-->>API: Claims (sub, scopes, exp)
    API-->>App: 200 profile
    App-->>User: Dashboard

    Note over App,Auth: Access token expires after 15 minutes
`,
  },
  {
    id: 'domain-model',
    title: 'Domain model',
    description: 'Orders, line items, products and their multiplicity.',
    category: 'Software development',
    type: 'class',
    code: `classDiagram
    class Customer {
      +String id
      +String email
      +placeOrder() Order
    }
    class Order {
      +String id
      +OrderStatus status
      +total() Money
    }
    class OrderItem {
      +int quantity
      +subtotal() Money
    }
    class Product {
      +String sku
      +Money price
    }
    class OrderStatus {
      <<enumeration>>
      PENDING
      PAID
      SHIPPED
      CANCELLED
    }

    Customer "1" --> "*" Order : places
    Order "1" *-- "1..*" OrderItem : contains
    OrderItem "*" --> "1" Product : references
    Order --> OrderStatus : has
`,
  },
  {
    id: 'order-lifecycle',
    title: 'Order lifecycle',
    description: 'States, transitions and terminal outcomes for an order.',
    category: 'Software development',
    type: 'state',
    code: `stateDiagram-v2
    [*] --> Draft
    Draft --> Submitted : submit()
    Submitted --> Paid : payment confirmed
    Submitted --> Cancelled : cancel()
    Paid --> Shipped : ship()
    Paid --> Refunded : refund()
    Shipped --> Delivered : delivery confirmed
    Delivered --> [*]
    Cancelled --> [*]
    Refunded --> [*]
`,
  },
  {
    id: 'blog-schema',
    title: 'Blog schema',
    description: 'Entity relationship diagram for users, posts and comments.',
    category: 'Software development',
    type: 'er',
    code: `erDiagram
    USER ||--o{ POST : writes
    USER ||--o{ COMMENT : writes
    POST ||--o{ COMMENT : has
    POST }o--|| CATEGORY : belongs_to

    USER {
        uuid id PK
        string email UK
        string name
        timestamp created_at
    }
    POST {
        uuid id PK
        uuid author_id FK
        uuid category_id FK
        string title
        text body
        string status
    }
    COMMENT {
        uuid id PK
        uuid post_id FK
        uuid author_id FK
        text body
    }
    CATEGORY {
        uuid id PK
        string slug UK
        string label
    }
`,
  },
  {
    id: 'release-branching',
    title: 'Release branching',
    description: 'Feature branch, review merge and a tagged release.',
    category: 'Software development',
    type: 'git',
    code: `gitGraph
    commit id: "chore: init"
    branch develop
    checkout develop
    commit id: "feat: editor"
    commit id: "feat: live preview"
    branch feature/export
    checkout feature/export
    commit id: "feat: svg export"
    commit id: "test: export"
    checkout develop
    merge feature/export
    checkout main
    merge develop tag: "v1.0.0"
    commit id: "docs: readme"
`,
  },
  {
    id: 'request-path',
    title: 'Request path',
    description: 'Browser to database through CDN, load balancer and cache.',
    category: 'Networking',
    type: 'flowchart',
    code: `flowchart LR
    U[Browser] -->|HTTPS| EDGE[Cloudflare edge]
    EDGE -->|cache hit| CACHE[(Edge cache)]
    EDGE -->|cache miss| LB[Load balancer]
    LB --> A1[App server 1]
    LB --> A2[App server 2]
    A1 --> DB[(PostgreSQL primary)]
    A2 --> DB
    A1 --> R[(Redis)]
    A2 --> R
    DB -->|streaming replication| REPLICA[(Read replica)]
`,
  },
  {
    id: 'tls-handshake',
    title: 'TLS handshake',
    description: 'TLS 1.3 handshake and the first encrypted request.',
    category: 'Networking',
    type: 'sequence',
    code: `sequenceDiagram
    autonumber
    participant C as Client
    participant S as Server

    C->>S: ClientHello (TLS 1.3, SNI, key share)
    S-->>C: ServerHello + certificate chain
    C->>C: Verify chain against trust store
    C->>S: Finished (handshake secret)
    S-->>C: Finished
    Note over C,S: Application data is encrypted from here on
    C->>S: GET / HTTP/2
    S-->>C: 200 OK
`,
  },
  {
    id: 'release-plan',
    title: 'Release plan',
    description: 'Eight week plan with discovery, build, hardening and launch.',
    category: 'Project planning',
    type: 'gantt',
    code: `gantt
    title Release 2.0 — 8 week plan
    dateFormat YYYY-MM-DD
    axisFormat %d %b

    section Discovery
    Interviews and scope        :done, disc1, 2026-01-05, 10d
    Technical spike             :done, disc2, after disc1, 5d

    section Build
    Data model and API          :active, build1, after disc2, 12d
    Editor and preview UI       :build2, after build1, 14d

    section Hardening
    Performance and a11y pass   :hard, after build2, 6d
    Beta with 20 users          :beta, after hard, 7d

    section Launch
    Release to production       :milestone, launch, after beta, 0d
`,
  },
  {
    id: 'time-split',
    title: 'Sprint time split',
    description: 'Where engineering hours go in a typical sprint.',
    category: 'Project planning',
    type: 'pie',
    code: `pie showData
    title Engineering time this sprint
    "New features" : 42
    "Bug fixes" : 23
    "Code review" : 14
    "Testing" : 11
    "Meetings" : 10
`,
  },
]

export const EXAMPLE_CATEGORIES: ExampleCategory[] = [
  'Software development',
  'Networking',
  'Project planning',
]
