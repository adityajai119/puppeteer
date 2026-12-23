/**
 * @license
 * Copyright 2018 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The base class for all Puppeteer-specific errors
 *
 * @public
 */
export class PuppeteerError extends Error {
  /**
   * @internal
   */
  constructor(message?: string, options?: ErrorOptions) {
    super(message, options);
    this.name = this.constructor.name;
  }

  /**
   * @internal
   */
  get [Symbol.toStringTag](): string {
    return this.constructor.name;
  }
}

/**
 * TimeoutError is emitted whenever certain operations are terminated due to
 * timeout.
 *
 * @remarks
 * Example operations are {@link Page.waitForSelector | page.waitForSelector} or
 * {@link PuppeteerNode.launch | puppeteer.launch}.
 *
 * @public
 */
export class TimeoutError extends PuppeteerError {}

/**
 * TouchError is thrown when an attempt is made to move or end a touch that does
 * not exist.
 * @public
 */
export class TouchError extends PuppeteerError {}

/**
 * ElementCoveredError is thrown when {@link ElementHandle.click} finds that
 * another element covers the click point, even after the element has been
 * scrolled to the center of the viewport.
 *
 * @public
 */
export class ElementCoveredError extends PuppeteerError {}

/**
 * ProtocolError is emitted whenever there is an error from the protocol.
 *
 * @public
 */
export class ProtocolError extends PuppeteerError {
  #code?: number;
  #originalMessage = '';
  #closeCode?: number;
  #closeMessage?: string;

  set code(code: number | undefined) {
    this.#code = code;
  }
  /**
   * @readonly
   * @public
   */
  get code(): number | undefined {
    return this.#code;
  }

  set originalMessage(originalMessage: string) {
    this.#originalMessage = originalMessage;
  }
  /**
   * @readonly
   * @public
   */
  get originalMessage(): string {
    return this.#originalMessage;
  }

  set closeCode(closeCode: number | undefined) {
    this.#closeCode = closeCode;
  }
  /**
   * The WebSocket close code reported by the transport, if the error happened
   * because the connection was closed with a close frame.
   *
   * @readonly
   * @public
   */
  get closeCode(): number | undefined {
    return this.#closeCode;
  }

  set closeMessage(closeMessage: string | undefined) {
    this.#closeMessage = closeMessage;
  }
  /**
   * The WebSocket close reason reported by the transport, if the error happened
   * because the connection was closed with a close frame.
   *
   * @readonly
   * @public
   */
  get closeMessage(): string | undefined {
    return this.#closeMessage;
  }
}

/**
 * Puppeteer will throw this error if a method is not
 * supported by the currently used protocol
 *
 * @public
 */
export class UnsupportedOperation extends PuppeteerError {}

/**
 * @internal
 */
export class TargetCloseError extends ProtocolError {}

/**
 * Thrown if underlying protocol connection has been closed.
 *
 * @public
 */
export class ConnectionClosedError extends ProtocolError {}
