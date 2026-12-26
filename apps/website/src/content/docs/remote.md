---
title: standard-log-remote
description: The remote reporter package, and what to do while it exports nothing.
---

:::danger
`standard-log-remote` 13.3.3 exports nothing. `createRemoteLogReporter` is in the published files,
but the package entry is empty and the package does not allow a deep import.
:::

```ts no-check
import { createRemoteLogReporter } from 'standard-log-remote' // does not exist
```

## Send logs with your own reporter

A reporter is a small object, so you can post entries yourself. This code is yours, not part of any package.

```ts
import { createStandardLog, type LogEntry, type LogReporter } from 'standard-log'

function createHttpReporter(url: string, send: typeof fetch = fetch): LogReporter<string> {
	return {
		id: 'remote',
		formatter: entry => JSON.stringify(entry),
		write(entry: LogEntry) {
			send(url, { method: 'POST', body: this.formatter(entry) }).catch(error => {
				console.warn(`unable to send log to ${url}:`, error)
			})
		}
	}
}

// Replace the network call to see what would be sent.
const sent: string[] = []
const fake: typeof fetch = async (_url, init) => {
	sent.push(String(init?.body))
	return new Response()
}

const reporter = createHttpReporter('https://logs.example.com', fake)
createStandardLog({ reporters: [reporter] }).getLogger('web').info('hello')

console.log(Object.keys(JSON.parse(sent[0] ?? '{}'))) // => [ 'id', 'level', 'args', 'timestamp' ]
```

The example was run with the network call replaced, not against a log service.

## If logs come from a browser

A browser log arrives from a machine you do not control. Treat what you receive as untrusted input:
limit its size, keep it apart from server logs, and do not show it back to users.
