/**
 * @license
 * Copyright 2020 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Details about how a connection was closed, as reported by the transport.
 *
 * @remarks
 * For WebSocket transports these come from the close frame sent by the peer,
 * which servers commonly use to report why they terminated the connection.
 * Transports that cannot report this information omit them.
 *
 * @public
 */
export interface ConnectionCloseDetails {
  /**
   * The WebSocket close code (for example, `1000` for a normal closure or
   * `1006` when the connection was lost without a close frame).
   */
  readonly closeCode: number;
  /**
   * The WebSocket close reason, or an empty string if the peer did not send
   * one.
   */
  readonly closeMessage: string;
}

/**
 * @public
 */
export interface ConnectionTransport {
  send(message: string): void;
  close(): void;
  onmessage?: (message: string) => void;
  onclose?: (details?: ConnectionCloseDetails) => void;
}
