/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { ErrorHandler, Injectable } from '@angular/core';

/** Session key holding the time of the last reload this handler triggered. */
export const CHUNK_RELOAD_KEY = 'mifosXChunkReloadAt';

/** A second failure within this window means the reload did not help, so the error is reported instead. */
const RELOAD_WINDOW_MS = 30_000;

const CHUNK_LOAD_FAILURE =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Loading chunk [\w-]+ failed|ChunkLoadError/i;

/** True when the error means a lazy-loaded file of the app could not be fetched. */
export function isChunkLoadError(error: unknown): boolean {
  const candidate = (error as { rejection?: unknown })?.rejection ?? error;
  const text =
    candidate instanceof Error
      ? `${candidate.name} ${candidate.message}`
      : typeof candidate === 'string'
        ? candidate
        : '';
  return CHUNK_LOAD_FAILURE.test(text);
}

/**
 * After a deploy, a browser still running the previous build asks for lazy-loaded files that the server no longer
 * has, so opening a page fails. Reloading picks up the new build. The reload happens at most once per window so a
 * genuinely missing file cannot cause a reload loop.
 */
@Injectable()
export class ChunkLoadErrorHandler extends ErrorHandler {
  override handleError(error: unknown): void {
    if (isChunkLoadError(error) && this.reloadOnce()) {
      return;
    }
    super.handleError(error);
  }

  private reloadOnce(): boolean {
    try {
      const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0);
      if (Date.now() - last < RELOAD_WINDOW_MS) {
        return false;
      }
      sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
    } catch {
      // Without session storage there is no loop guard, so do not reload automatically.
      return false;
    }
    this.reload();
    return true;
  }

  /** Separate so tests can replace it. */
  reload(): void {
    window.location.reload();
  }
}
