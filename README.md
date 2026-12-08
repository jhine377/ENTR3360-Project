# EPCMst Opportunity Intelligence

An ENTR 3360 prototype for EPCM business development teams researching early-stage pipeline and facility opportunities in Canada and the United States.

**Live:** https://epcmst-intelligence.vercel.app  
**Backup:** https://entr3360-project.vercel.app

## Workflow
1. Sign in to the workspace.
2. Discover public project signals using Serper; OpenAI qualifies candidates and suggests existing-project matches.
3. Approve, dismiss or attach candidates to an existing opportunity. Add a manual opportunity when a project is already known.
4. Open the intelligence brief, research targeted news, environmental assessments, regulatory filings and engineering activity, and verify original sources before approving updates.
5. Track pursuit stage and confirm stakeholder profile links. Authorized workspace members share decisions.

## Stack and local development
Next.js App Router, React, TypeScript, Tailwind CSS, Supabase Postgres/Auth, Serper Search and OpenAI Responses API. Hosted on Vercel.

Use a Node.js version supported by the installed Next.js release. From the repository root:

```sh
npm ci
npm run dev
npm run build
npm run lint
```

Open http://localhost:3000. Configure a local `.env.local` (ignored by Git) with these **variable names**:
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
- SERPER_API_KEY
- OPENAI_API_KEY

Only Supabase's public URL and publishable key belong in browser code. Keep the Serper and OpenAI keys server-side. Do not commit credentials or test-account passwords. Test account details are supplied privately in the course submission.

## Database setup
The existing hosted Supabase project contains the initial reference and synthetic seed data. A complete baseline schema and seed export are not bundled; the incremental SQL files in this repository are not a standalone fresh-install database. Obtain an authorized, sanitized baseline schema and labelled demonstration dataset before recreating the database locally. Never export private workspace records into a public repository.

The incremental migrations build on the baseline tables (projects, project_signals, project_contacts, saved_opportunities). Review and apply in dependency order to a backup/test database: pursuit-workflow.sql; assignment-5-discovery-reviews.sql; assignment-5-review-source-urls.sql; final-pipeline.sql; final-enrichment.sql; final-duplicate-merge.sql; final-merge-owner-aliases.sql; shared-workspace.sql; saved-opportunities-unique.sql. Apply only migrations not already present in the target database; review dependencies and existing constraints before execution. The live database already has the saved-opportunity unique index. Membership assignment is a separate administrator-only operation. New accounts start with isolated workspaces.

Core tables:
- projects: reference project identities, stages and descriptions.
- project_signals: evidence and timing linked to reference projects.
- project_contacts: potential stakeholders linked to reference projects.
- saved_opportunities: workspace pursuit records and stages.
- discovery_candidate_reviews: decisions, approved live/manual opportunities and attached evidence; links to reference projects or approved discovery roots.
- user_contact_links: workspace-confirmed profile links.
- workspace_members: administrator-maintained membership mapping.

## API map
All routes below require a valid Supabase user token; workspace routes resolve the workspace owner and enforce database policies. Public landing, sign-in and reset pages are not private API endpoints.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /api/projects | List reference projects |
| GET | /api/projects/[id] | Reference project detail |
| GET | /api/signals | Read project signals |
| GET | /api/contacts | Read project contacts |
| GET / PATCH | /api/pursuits | Read or update saved pursuits |
| GET / POST | /api/reviews | Read or decide discovery reviews |
| PATCH | /api/discovery-pursuit | Update approved opportunity stage |
| POST | /api/discovery-merge | Consolidate duplicate opportunities |
| POST | /api/project-enrichment | Link discovery evidence |
| POST | /api/opportunity-discovery | Search public market signals |
| POST | /api/opportunity-qualification | AI-assisted qualification |
| POST | /api/manual-opportunities | Create manual opportunity |
| POST | /api/project-intelligence | Targeted search or approve evidence |

## Code map
- app/: landing, authentication, dashboard, discovery, opportunities, privacy and API routes.
- components/: shared navigation, forms, pursuit controls and targeted intelligence.
- context/: authentication state.
- lib/: Supabase connection, authenticated API helpers and business logic.
- supabase/: incremental SQL migrations.
- public/: brand assets.

## Deployment
Connect the repository to Vercel, select Next.js, configure the four environment variables for the intended environments, and deploy main. Use a preview branch to test changes before merging. Set Supabase Auth Site URL to the intended production URL and explicitly allow the production and backup reset-password redirects plus approved preview/development URLs. The current deployment uses a branded Vercel subdomain rather than a separately purchased custom domain. A previous successful Vercel deployment can be restored if necessary; database migrations require independent backup and rollback planning.

## Privacy, limitations and known issues
Reference data includes labelled synthetic and selected public records. Do not treat synthetic contacts or projects as market intelligence. Search coverage depends on indexed public pages and does not represent complete regulator databases. AI reads public search snippets and selected project identities, not full filings, and can make mistakes; verify every source. Users approve evidence before it is added. LinkedIn research uses public search links and human confirmation, not an unrestricted LinkedIn API. Automated monitoring, a full standalone seed export and separately purchased domain are future improvements. Do not enter confidential information or unnecessary personal details. See /privacy for data use. Provider spend limits, live database policy verification and deployment smoke tests are operational checks, not guarantees established by this README.
