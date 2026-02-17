# Collaborative Form System for TanStack Start

A real-time collaborative form system built with TanStack Start, Server-Sent Events (SSE), and Turso database.

## Features

- ✅ Real-time collaboration on form fields
- ✅ Per-field visual feedback (color highlighting when users focus)
- ✅ Show who's collaborating with avatars
- ✅ Two submit modes: "any user can submit" OR "all users must be ready"
- ✅ Supervisor mode (read-only observer)
- ✅ QR code sharing for easy invites
- ✅ Simple token-based authentication
- ✅ Universal wrapper works on any form
- ✅ <10 concurrent users support
- ✅ Built-in reconnection handling

## Architecture

- **Server → Client**: Server-Sent Events (SSE) for real-time updates
- **Client → Server**: TanStack Start server functions
- **Database**: Turso libsql with Drizzle ORM
- **State**: Last-write-wins (simple, no CRDT needed)

## Setup Instructions

### 1. Environment Configuration

Create a `.env` file in the project root:

\`\`\`bash
cp .env.example .env
\`\`\`

Edit `.env` and add your Turso database credentials:

\`\`\`env
DB_URL=libsql://your-database-url.turso.io
DB_TOKEN=your-database-auth-token
\`\`\`

### 2. Database Setup

Push the database schema to Turso:

\`\`\`bash
pnpm db:push
\`\`\`

This will create all the necessary tables:
- `collab_sessions` - Session metadata
- `collab_participants` - Users in each session
- `collab_form_state` - Form field values
- `collab_awareness` - Who's editing what
- `collab_invites` - Invite tokens

### 3. Run the Development Server

\`\`\`bash
pnpm dev
\`\`\`

Visit `http://localhost:3000/example-form` to see the example collaborative form.

## Usage

### Basic Integration

Wrap any existing form with collaborative components:

\`\`\`tsx
import { createFileRoute } from '@tanstack/react-router';
import { CollaborativeProvider } from '../components/CollaborativeProvider';
import { CollabInput } from '../components/CollabInput';
import { ParticipantsHeader } from '../components/ParticipantsHeader';
import { CollabSubmitControl } from '../components/CollabSubmitControl';
import { CollabToggle } from '../components/CollabToggle';
import { InviteQRCode } from '../components/InviteQRCode';

export const Route = createFileRoute('/my-form')({
  component: MyFormPage,
  validateSearch: (search: Record<string, unknown>) => ({
    collab: (search.collab as string) || null,
  }),
});

function MyFormPage() {
  const { collab: sessionId } = Route.useSearch();
  const userToken = sessionId ? sessionStorage.getItem(\`collab-token-\${sessionId}\`) : null;
  const inviteToken = sessionId ? sessionStorage.getItem(\`collab-invite-\${sessionId}\`) : null;

  const handleSubmit = async (finalData: Record<string, any>) => {
    console.log('Submitted:', finalData);
    // Process submission
  };

  // Not in collab mode
  if (!sessionId || !userToken) {
    return (
      <div>
        <h1>My Form</h1>
        <CollabToggle submitMode="any" />

        <form>
          {/* Regular form fields */}
        </form>
      </div>
    );
  }

  // Collaborative mode
  return (
    <CollaborativeProvider sessionId={sessionId} userToken={userToken}>
      <ParticipantsHeader />
      {inviteToken && <InviteQRCode inviteToken={inviteToken} />}

      <form>
        <CollabInput name="field1" label="Field 1">
          <input type="text" />
        </CollabInput>

        <CollabInput name="field2" label="Field 2">
          <textarea />
        </CollabInput>

        <CollabSubmitControl onSubmit={handleSubmit} />
      </form>
    </CollaborativeProvider>
  );
}
\`\`\`

## Components

### \`<CollaborativeProvider>\`

Wraps your form and provides collaboration context.

**Props:**
- `sessionId`: The session ID from URL params
- `userToken`: The user's token from sessionStorage
- `children`: Your form components

### \`<CollabInput>\`

Wraps individual form inputs to add collaboration features.

**Props:**
- `name`: Field name (must be unique in the form)
- `label`: Field label
- `children`: Single input element (`<input>`, `<textarea>`, or `<select>`)

**Features:**
- Shows who's currently editing the field
- Color-coded background when someone focuses
- Handles read-only for supervisors

### \`<ParticipantsHeader>\`

Shows who's currently collaborating with avatars.

**Features:**
- Connection status indicator
- Session ID display
- Ready count for consensus mode
- User avatars with role indicators

### \`<CollabSubmitControl>\`

Handles form submission based on the selected mode.

**Props:**
- `onSubmit`: Callback function receiving final form data

**Modes:**
- **Any**: Any user can submit immediately
- **Consensus**: All users must click "Ready" before submission

### \`<CollabToggle>\`

Button to start a collaborative session.

**Props:**
- `submitMode`: Default submit mode (`'any'` or `'consensus'`)

### \`<InviteQRCode>\`

Generates QR code and shareable link for inviting others.

**Props:**
- `inviteToken`: The invite token from sessionStorage

## Workflow

1. **Host** clicks "Start Collaborative Session"
2. System creates session and auto-joins host
3. Host shares QR code or link
4. **Peers** scan QR/click link → land on `/collab/join`
5. Peers enter name and choose role (editor/supervisor)
6. All users connect via SSE
7. Real-time edits sync across all users
8. Submit when ready (based on mode)

## Submit Modes

### Any User Can Submit

- Default mode
- First person to click "Submit" finalizes the form
- Best for quick collaboration

### All Users Must Be Ready

- Consensus mode
- Each user must click "Mark Ready"
- Submit button only enabled when all ready
- Best for reviewed submissions

## API Routes

### SSE Endpoint

`GET /api/collab/sse/:sessionId`

Streams real-time events:
- `initial-state` - Full session state on connect
- `field-update` - Field value changed
- `awareness-change` - User focus changed
- `participant-join` - New user joined
- `participant-leave` - User left
- `ready-state-change` - Ready state toggled
- `submit-triggered` - Form submitted
- `session-closed` - Session ended

### Server Functions

Located in `/src/lib/collab.server.ts`:

- `createSessionFn` - Create new session
- `joinSessionFn` - Join via invite token
- `updateFieldFn` - Update field value
- `updateAwarenessFn` - Update focus state
- `setReadyStateFn` - Set ready state
- `submitFormFn` - Submit form
- `heartbeatFn` - Keep connection alive

## Database Scripts

\`\`\`bash
# Generate migrations
pnpm db:generate

# Push schema to database
pnpm db:push

# Open Drizzle Studio (visual DB manager)
pnpm db:studio
\`\`\`

## Troubleshooting

### SSE Connection Issues

If SSE doesn't connect:
1. Check browser console for errors
2. Verify `DB_URL` and `DB_TOKEN` in `.env`
3. Ensure database tables exist (`pnpm db:push`)
4. Check server logs for authentication errors

### Form State Not Syncing

1. Check browser network tab for SSE connection
2. Verify all participants are connected (green dot in header)
3. Check console for field update errors
4. Ensure field names are unique

### Submit Not Working

1. In consensus mode, check all users are ready
2. Verify user role (supervisors can't submit)
3. Check console for submission errors

## Extending

### Add Custom Fields

Just wrap with `<CollabInput>`:

\`\`\`tsx
<CollabInput name="custom_field" label="My Custom Field">
  <input type="text" />
</CollabInput>
\`\`\`

### File Uploads (Future)

File uploads are not yet implemented. To add:
1. Store file metadata in form state
2. Use separate upload service (e.g., UploadThing)
3. Sync file references via SSE

### Cleanup Old Sessions

Add a cron job to delete expired sessions:

\`\`\`typescript
// Cleanup sessions older than 24 hours
await db.delete(collabSessions)
  .where(lt(collabSessions.expiresAt, new Date()));
\`\`\`

## License

MIT
