# Quick Start Guide

Get your collaborative forms up and running in 5 minutes!

## Prerequisites

- Node.js 18+ installed
- A Turso database (free tier works great)
- pnpm installed

## Step 1: Get Turso Database Credentials

If you don't have a Turso database yet:

\`\`\`bash
# Install Turso CLI
curl -sSfL https://get.tur.so/install.sh | bash

# Create a database
turso db create my-collab-db

# Get database URL
turso db show my-collab-db --url

# Create authentication token
turso db tokens create my-collab-db
\`\`\`

## Step 2: Configure Environment

\`\`\`bash
# Copy example env file
cp .env.example .env

# Edit .env and add your credentials
# DB_URL=libsql://[your-db-url].turso.io
# DB_TOKEN=[your-auth-token]
\`\`\`

## Step 3: Setup Database

\`\`\`bash
# Install dependencies (if not already done)
pnpm install

# Push schema to database
pnpm db:push
\`\`\`

You should see output confirming the tables were created.

## Step 4: Start Development Server

\`\`\`bash
pnpm dev
\`\`\`

## Step 5: Try the Example

1. Open `http://localhost:3000/example-form` in your browser
2. Click "Start Collaborative Session"
3. Choose submit mode (try "Any user can submit" first)
4. Click "Start Collaborative Session"
5. Click "Show QR Code to Invite"
6. Open the same URL in another browser/device OR scan the QR code
7. Enter your name and click "Join Session"
8. Start typing in the form fields - watch them sync in real-time! 🎉

## What's Happening?

When you type in a field:
- Your browser sends the update to the server
- Server stores it in Turso database
- Server broadcasts update via SSE to all connected clients
- Other users' browsers receive the update and show the change
- The field background shows who's editing with their color

## Next Steps

### Create Your Own Collaborative Form

1. Create a new route file (e.g., `src/routes/my-form.tsx`)
2. Copy the structure from `example-form.tsx`
3. Replace the form fields with your own
4. Wrap each input with `<CollabInput>`

### Minimal Example

\`\`\`tsx
import { createFileRoute } from '@tanstack/react-router';
import {
  CollaborativeProvider,
  CollabInput,
  ParticipantsHeader,
  CollabSubmitControl,
  CollabToggle,
} from '../components';

export const Route = createFileRoute('/my-form')({
  component: MyForm,
  validateSearch: (search: Record<string, unknown>) => ({
    collab: (search.collab as string) || null,
  }),
});

function MyForm() {
  const { collab: sessionId } = Route.useSearch();
  const userToken = sessionId ? sessionStorage.getItem(\`collab-token-\${sessionId}\`) : null;

  if (!sessionId || !userToken) {
    return (
      <>
        <h1>My Form</h1>
        <CollabToggle />
        {/* Your normal form */}
      </>
    );
  }

  return (
    <CollaborativeProvider sessionId={sessionId} userToken={userToken}>
      <ParticipantsHeader />
      <form>
        <CollabInput name="title" label="Title">
          <input type="text" />
        </CollabInput>
        <CollabSubmitControl onSubmit={(data) => console.log(data)} />
      </form>
    </CollaborativeProvider>
  );
}
\`\`\`

## Debugging Tips

### Check SSE Connection

Open browser DevTools → Network tab → Filter by "sse" → Should see a long-running request

### Check Database

\`\`\`bash
pnpm db:studio
\`\`\`

This opens Drizzle Studio where you can view all tables and data.

### Common Issues

**"Unauthorized" error**: Check your `DB_TOKEN` is correct in `.env`

**Fields not syncing**: Check browser console for errors, verify SSE connection is active

**Can't submit**: In consensus mode, all users must click "Mark Ready" first

## Performance

- Supports <10 concurrent users per session (tested)
- SSE is lightweight and efficient
- Sessions auto-expire after 24 hours
- Heartbeat keeps connections alive

## Security Notes

- This uses simple token-based auth (no passwords)
- Tokens are stored in sessionStorage (cleared on tab close)
- Anyone with an invite link can join
- For production, add proper authentication

## What's Next?

- Read `COLLAB_README.md` for full documentation
- Explore the example form to understand patterns
- Check out the server functions in `src/lib/collab.server.ts`
- Customize colors, styles, and behavior as needed

Happy collaborating! 🚀
