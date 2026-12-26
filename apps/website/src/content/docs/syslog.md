---
title: standard-log-syslog
description: Format log entries as syslog lines.
---

```sh
npm install standard-log standard-log-syslog
```

This package formats text. It opens no socket and writes no file: you send the line where you want it.
No syslog server was used to check this page.

## createSyslogFormatter

```ts no-check
createSyslogFormatter(options: {
	facility: number
	version: number
	hostname?: string
	appname?: string
	procid?: string
	msgid?: string
}): (entry: LogEntry) => string
```

`options` is required. The text fields default to `-`.
Returns `<priority>version time hostname appname procid msgid - ` followed by the arguments as JSON,
where priority is `facility * 8 + toSyslogLevel(entry.level)`.

The formatter returns a string. The console reporter expects an array, so wrap it in one.
Passed directly, the console reporter prints the line one character at a time.

```ts
import { createConsoleLogReporter, createStandardLog } from 'standard-log'
import { createSyslogFormatter } from 'standard-log-syslog'

const format = createSyslogFormatter({ facility: 1, version: 1, appname: 'shop' })
const reporter = createConsoleLogReporter({ formatter: entry => [format(entry)] })
createStandardLog({ reporters: [reporter] }).getLogger('api').info('started')

const entry = { id: 'api', level: 500, args: ['disk', { free: 2 }], timestamp: new Date(0) }
console.log(format(entry)) // => '<12>1 1970-01-01T00:00:00.000Z - shop - - - ["disk",{"free":2}]'
```

The logger id is not in the line. Arguments that `JSON.stringify` cannot write, such as a `BigInt`, throw.

```ts
import { createSyslogFormatter } from 'standard-log-syslog'

const format = createSyslogFormatter({ facility: 1, version: 1 })

format({ id: 'a', level: 700, args: [1n], timestamp: new Date(0) }) // => throws TypeError
```

## Level conversions

```ts no-check
toSyslogLevel(level: number): number
toSyslogSeverity(level: number): string
toSyslogKeyword(level: number): string
```

| Log level | `toSyslogLevel` | `toSyslogSeverity` | `toSyslogKeyword` |
| --- | --- | --- | --- |
| `emergency` (100) | 0 | `emergency` | `emerg` |
| `alert` (200) | 1 | `alert` | `alert` |
| `critical` (300) | 2 | `critical` | `crit` |
| `error` (400) | 3 | `error` | `err` |
| `warn` (500) | 4 | `warning` | `warning` |
| `notice` (600) | 5 | `notice` | `notice` |
| `info` (700) | 6 | `informational` | `info` |
| `debug` (800) and above | 7 | `debug` | `debug` |

```ts
import { toSyslogKeyword, toSyslogLevel, toSyslogSeverity } from 'standard-log-syslog'

console.log(toSyslogLevel(400)) // => 3
console.log(toSyslogSeverity(400)) // => 'error'
console.log(toSyslogKeyword(400)) // => 'err'
console.log(toSyslogLevel(900)) // => 7
```

The number and the names round in different directions for a level between two values.

```ts
import { toSyslogKeyword, toSyslogLevel } from 'standard-log-syslog'

console.log(toSyslogLevel(501)) // => 5
console.log(toSyslogKeyword(501)) // => 'warning'
console.log(toSyslogLevel(0)) // => -1
```
