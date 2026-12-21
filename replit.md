# Concho Valley Disc Golf Association (CVDGA) Website

## Overview
A community website for the Concho Valley Disc Golf Association based in San Angelo, Texas. Built with an early 2000s retro-inspired design aesthetic.

## Tech Stack
- **Frontend**: React + TypeScript, TanStack Query, wouter routing, Tailwind CSS, shadcn/ui
- **Backend**: Express.js + TypeScript, Passport.js (local strategy), express-session
- **Database**: PostgreSQL with Drizzle ORM
- **Auth**: Username/password with scrypt hashing, session-based

## Architecture
- `shared/schema.ts` - All database models and Zod validation schemas
- `server/db.ts` - Database connection pool
- `server/storage.ts` - Data access layer with all CRUD operations
- `server/routes.ts` - Express API routes with auth middleware
- `server/scraper.ts` - UDisc league scraper (parses schedule pages, extracts upcoming events, filters canceled events)
- `server/seed.ts` - Database seed data
- `client/src/components/retro-layout.tsx` - Main layout with nav, footer, hit counter, ad spaces
- `client/src/hooks/use-auth.ts` - Auth hook
- `client/src/pages/` - All page components

## User Roles
- **user** (default): Standard access - can view forums, create threads/comments, react
- **moderator**: Can edit and delete forum threads and comments (in addition to user abilities)
- **historian**: Can create, edit, and delete historical events (in addition to user abilities)
- **admin**: Full access - all moderator + historian abilities, plus admin panel access (announcements, club management, user management, leagues, scrape health)

## Features
- User authentication (register/login with username & password)
- Role-based access control (user, moderator, historian, admin)
- Forums (threads, comments, like/dislike reactions, image/video attachments, polls) - requires login; moderators can edit/delete
- Forum attachments uploaded via multer to /uploads directory (images: jpg/png/gif/webp, videos: mp4/webm/mov, max 50MB per file, up to 10 per post)
- News & Announcements
- Club Info (officers, sponsors, about)
- History page (year-based events) - historians can create/edit/delete directly from the page
- League Info (leagues, events directly associated with leagues, player pages, leaderboards) with UDisc scraping
- UDisc league scraping (scrapes schedule pages for upcoming events, filters canceled, stores events directly under leagues; cheerio for HTML parsing)
- Profile management (display name, email, privacy, UDisc username, PDGA number, email notifications, profile picture upload)
- PDGA integration: users can enter their PDGA number; saving auto-scrapes their Current Rating from pdga.com/player/{number} using cheerio (parses li.current-rating)
- Public profile pages (/user/:id) - shows display name, profile picture, UDisc username, PDGA number (linked to pdga.com), PDGA rating, member since date; private profiles show lock icon and no info
- Profile pictures displayed as avatars in forum threads and comments (clickable to view public profile)
- Membership application form (/membership) - public form collecting name, email, phone, UDisc username, and optional message; submissions stored in DB and reviewable by admins at GET /api/admin/membership; CTA banners on home and club pages
- Community Marketplace (/marketplace) — member listings with Buy Now, offers, and buyer–seller messaging. Legacy /shop URLs redirect to /marketplace. PostgreSQL tables remain shop_listings, shop_requests, and shop_request_messages.
- Site-wide search
- Admin panel (announcements, club management, history, user management with role dropdown, leagues, scrape health, kanban board)
- Hit counter footer
- Designated ad spaces
- Early 2000s retro styling

## Database Tables
users (includes pdga_number, pdga_rating columns), forum_threads, forum_comments, forum_reactions, forum_poll_options, forum_poll_votes, announcements, club_officers (with optional user_id FK to users for profile linking), club_sponsors, club_info, history_events, leagues, league_events (directly associated with leagues via league_id FK), league_players, league_results, scrape_log, hit_counter, transaction_categories, transactions, kanban_buckets, kanban_items, kanban_item_assignees, kanban_subtasks, membership_applications, shop_listings, shop_requests, shop_request_messages
