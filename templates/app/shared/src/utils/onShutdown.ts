/** Finishes running requests when the process is asked to stop, for example by Docker. */
export function onShutdown(close: () => Promise<unknown>): void {
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, async () => {
      // Don't wait forever for connections that never end.
      setTimeout(() => process.exit(1), 10_000).unref()
      await close()
      process.exit(0)
    })
  }
}
