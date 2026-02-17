// SSE Event Types
export type SSEEvent =
  | { type: 'field-update'; field: string; value: any; updatedBy: string; timestamp: number }
  | { type: 'awareness-change'; userToken: string; userName: string; color: string; focusedField: string | null }
  | { type: 'participant-join'; participant: { userToken: string; userName: string; color: string; role: string } }
  | { type: 'participant-leave'; userToken: string }
  | { type: 'ready-state-change'; userToken: string; isReady: boolean }
  | { type: 'submit-triggered'; submittedBy: string }
  | { type: 'session-closed' }
  | { type: 'initial-state'; formData: Record<string, any>; participants: any[]; awarenessStates: any[] };

// Store active SSE connections per session
const sessionConnections = new Map<string, Set<WritableStreamDefaultWriter<Uint8Array>>>();

export class SessionManager {
  // Add a new SSE connection to a session
  static addConnection(sessionId: string, writer: WritableStreamDefaultWriter<Uint8Array>) {
    if (!sessionConnections.has(sessionId)) {
      sessionConnections.set(sessionId, new Set());
    }
    sessionConnections.get(sessionId)!.add(writer);
    console.log(`[SessionManager] Added connection to session ${sessionId}. Total: ${sessionConnections.get(sessionId)!.size}`);
  }

  // Remove a connection from a session
  static removeConnection(sessionId: string, writer: WritableStreamDefaultWriter<Uint8Array>) {
    const connections = sessionConnections.get(sessionId);
    if (connections) {
      connections.delete(writer);
      console.log(`[SessionManager] Removed connection from session ${sessionId}. Remaining: ${connections.size}`);

      // Clean up empty session
      if (connections.size === 0) {
        sessionConnections.delete(sessionId);
        console.log(`[SessionManager] Session ${sessionId} has no more connections`);
      }
    }
  }

  // Broadcast an event to all connections in a session
  static async broadcast(sessionId: string, event: SSEEvent) {
    const connections = sessionConnections.get(sessionId);
    if (!connections || connections.size === 0) {
      console.log(`[SessionManager] No connections for session ${sessionId}`);
      return;
    }

    const encoder = new TextEncoder();
    const payload = `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
    const encoded = encoder.encode(payload);

    const deadConnections: WritableStreamDefaultWriter<Uint8Array>[] = [];

    for (const writer of connections) {
      try {
        await writer.write(encoded);
      } catch (error) {
        console.error(`[SessionManager] Failed to write to connection:`, error);
        deadConnections.push(writer);
      }
    }

    // Remove dead connections
    for (const deadWriter of deadConnections) {
      this.removeConnection(sessionId, deadWriter);
    }

    console.log(`[SessionManager] Broadcasted ${event.type} to ${connections.size - deadConnections.length} connections in session ${sessionId}`);
  }

  // Get connection count for a session
  static getConnectionCount(sessionId: string): number {
    return sessionConnections.get(sessionId)?.size || 0;
  }

  // Close all connections in a session
  static async closeSession(sessionId: string) {
    const connections = sessionConnections.get(sessionId);
    if (!connections) return;

    // Send session-closed event
    await this.broadcast(sessionId, { type: 'session-closed' });

    // Close all writers
    for (const writer of connections) {
      try {
        await writer.close();
      } catch (error) {
        console.error(`[SessionManager] Error closing writer:`, error);
      }
    }

    sessionConnections.delete(sessionId);
    console.log(`[SessionManager] Closed session ${sessionId}`);
  }
}
