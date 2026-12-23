/**
 * @license
 * Copyright 2026 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */

import {afterEach, describe, it} from 'node:test';

import expect from 'expect';

import type {
  ConnectionCloseDetails,
  ConnectionTransport,
} from '../common/ConnectionTransport.js';
import {ConnectionClosedError, TargetCloseError} from '../common/Errors.js';
import {createIncrementalIdGenerator} from '../util/incremental-id-generator.js';

import {Connection} from './Connection.js';

interface SentCommand {
  id: number;
  method: string;
  params?: {targetId?: string};
}

/**
 * Records the commands a {@link Connection} sends and lets a test reply to
 * them in place of the browser.
 */
class MockTransport implements ConnectionTransport {
  onmessage?: (message: string) => void;
  onclose?: (details?: ConnectionCloseDetails) => void;
  readonly sent: SentCommand[] = [];
  closed = false;

  send(message: string): void {
    this.sent.push(JSON.parse(message));
  }

  close(): void {
    this.closed = true;
  }

  /**
   * Closes the transport the way a WebSocket does, reporting how the peer
   * ended the connection when it sent a close frame.
   */
  simulateClose(details?: ConnectionCloseDetails): void {
    this.onclose?.(details);
  }

  /**
   * Completes a `Target.attachToTarget` command the way Chrome does: the
   * `Target.attachedToTarget` event first, then the command response.
   */
  acceptAttach(command: SentCommand, sessionId: string): void {
    this.#receive({
      method: 'Target.attachedToTarget',
      params: {
        sessionId,
        targetInfo: {targetId: command.params?.targetId, type: 'page'},
        waitingForDebugger: false,
      },
    });
    this.#receive({id: command.id, result: {sessionId}});
  }

  rejectAttach(command: SentCommand): void {
    this.#receive({
      id: command.id,
      error: {code: -32602, message: 'No target with given id found'},
    });
  }

  #receive(message: object): void {
    this.onmessage?.(JSON.stringify(message));
  }
}

describe('Connection', () => {
  const targetId = 'target-id';
  const connections: Connection[] = [];

  function createConnection(): {
    connection: Connection;
    transport: MockTransport;
  } {
    const transport = new MockTransport();
    const connection = new Connection(
      'ws://127.0.0.1',
      transport,
      0,
      undefined,
      false,
      createIncrementalIdGenerator(),
      () => {
        return undefined;
      },
    );
    connections.push(connection);
    return {connection, transport};
  }

  afterEach(() => {
    // Rejects anything a failed test left pending, so its timers don't keep
    // the process alive.
    for (const connection of connections.splice(0)) {
      connection.dispose();
    }
  });

  describe('close details', () => {
    it('should expose the close details on pending commands', async () => {
      const {connection, transport} = createConnection();
      const command = connection.send('Browser.getVersion');

      transport.simulateClose({
        closeCode: 4001,
        closeMessage: 'proxy discarded',
      });

      const error = await command.catch(error => {
        return error;
      });
      expect(error).toBeInstanceOf(TargetCloseError);
      expect(error.closeCode).toBe(4001);
      expect(error.closeMessage).toBe('proxy discarded');
    });

    it('should expose the close details on commands sent after the connection closed', async () => {
      const {connection, transport} = createConnection();

      transport.simulateClose({closeCode: 1006, closeMessage: ''});

      const error = await connection.send('Browser.getVersion').catch(error => {
        return error;
      });
      expect(error).toBeInstanceOf(ConnectionClosedError);
      expect(error.closeCode).toBe(1006);
      expect(error.closeMessage).toBe('');
    });

    it('should expose the close details on pending session commands', async () => {
      const {connection, transport} = createConnection();
      const attach = connection._createSession({targetId}, false);
      transport.acceptAttach(transport.sent[0]!, 'session-id');
      const session = await attach;

      const command = session.send('Runtime.evaluate', {expression: '1'});
      transport.simulateClose({
        closeCode: 4001,
        closeMessage: 'proxy discarded',
      });

      const error = await command.catch(error => {
        return error;
      });
      expect(error).toBeInstanceOf(TargetCloseError);
      expect(error.closeCode).toBe(4001);
      expect(error.closeMessage).toBe('proxy discarded');
    });

    it('should expose the close details on session commands sent after the connection closed', async () => {
      const {connection, transport} = createConnection();
      const attach = connection._createSession({targetId}, false);
      transport.acceptAttach(transport.sent[0]!, 'session-id');
      const session = await attach;

      transport.simulateClose({closeCode: 1006, closeMessage: ''});

      const error = await session
        .send('Runtime.evaluate', {expression: '1'})
        .catch(error => {
          return error;
        });
      expect(error).toBeInstanceOf(TargetCloseError);
      expect(error.closeCode).toBe(1006);
      expect(error.closeMessage).toBe('');
    });

    it('should not set close details when the transport does not report them', async () => {
      const {connection, transport} = createConnection();
      const command = connection.send('Browser.getVersion');

      transport.simulateClose();

      const error = await command.catch(error => {
        return error;
      });
      expect(error.closeCode).toBeUndefined();
      expect(error.closeMessage).toBeUndefined();
    });
  });

  describe('isAutoAttached', () => {
    it('should report the target as auto-attached again after a manual attach is rejected', async () => {
      const {connection, transport} = createConnection();

      const attach = connection._createSession({targetId}, false);
      expect(connection.isAutoAttached(targetId)).toBe(false);

      transport.rejectAttach(transport.sent[0]!);
      await expect(attach).rejects.toThrow('No target with given id found');

      expect(connection.isAutoAttached(targetId)).toBe(true);
    });

    it('should not let an emulated attach clear a pending manual attach', async () => {
      const {connection, transport} = createConnection();

      const manual = connection._createSession({targetId}, false);
      const emulated = connection._createSession({targetId}, true);
      const [manualCommand, emulatedCommand] = transport.sent;

      transport.acceptAttach(emulatedCommand!, 'emulated-session');
      await emulated;
      expect(connection.isAutoAttached(targetId)).toBe(false);

      transport.acceptAttach(manualCommand!, 'manual-session');
      await manual;
      expect(connection.isAutoAttached(targetId)).toBe(true);
    });
  });
});
