/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { CHUNK_RELOAD_KEY, ChunkLoadErrorHandler, isChunkLoadError } from './chunk-load-error.handler';

describe('ChunkLoadErrorHandler', () => {
  const staleChunk = new TypeError(
    'Failed to fetch dynamically imported module: https://pay.racinesolutions.com/clients.module-IDDJCZM2.js'
  );
  let handler: ChunkLoadErrorHandler;
  let reload: jest.SpyInstance;
  let report: jest.SpyInstance;

  beforeEach(() => {
    // The shared jest setup stubs sessionStorage with no-ops; this handler needs one that remembers.
    const store = new Map<string, string>();
    jest.spyOn(sessionStorage, 'getItem').mockImplementation((key) => store.get(key) ?? null);
    jest.spyOn(sessionStorage, 'setItem').mockImplementation((key, value) => void store.set(key, String(value)));
    handler = new ChunkLoadErrorHandler();
    reload = jest.spyOn(handler, 'reload').mockImplementation(() => undefined);
    report = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('recognises failed lazy-module loads, also when wrapped in a promise rejection', () => {
    expect(isChunkLoadError(staleChunk)).toBe(true);
    expect(isChunkLoadError({ rejection: staleChunk })).toBe(true);
    expect(isChunkLoadError(new Error('Loading chunk 42 failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });

  it('reloads the page once when a lazy module cannot be fetched', () => {
    handler.handleError(staleChunk);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(report).not.toHaveBeenCalled();
    expect(sessionStorage.setItem).toHaveBeenCalledWith(CHUNK_RELOAD_KEY, expect.any(String));
  });

  it('reports instead of reloading again when the failure repeats right after a reload', () => {
    handler.handleError(staleChunk);
    handler.handleError(staleChunk);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalled();
  });

  it('reports other errors without reloading', () => {
    handler.handleError(new Error('Something else'));

    expect(reload).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalled();
  });
});
