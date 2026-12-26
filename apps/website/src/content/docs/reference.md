---
title: API reference
description: Every export of standard-log and standard-log/testing, with examples.
---

The examples use a memory reporter so the result can be shown. Read [behavior and limits](/standard-log/behavior/)
for the edge cases.

## Log systems

### createStandardLog

```ts no-check
createStandardLog<N extends string>(options?: StandardLogOptions<N>): StandardLog<N>
```

Returns a log system with its own loggers, level and reporters.

| Option | Default | Meaning |
| --- | --- | --- |
| `logLevel` | `logLevels.info` | messages above this level are dropped |
| `reporters` | one console reporter | where entries go; `[]` means nowhere |
| `customLevels` | none | extra level names and numbers; each becomes a logger method |

```ts
import { createMemoryLogReporter, createStandardLog } from 'standard-log'

const memory = createMemoryLogReporter()
const sl = createStandardLog({ reporters: [memory], customLevels: { important: 501 } })
const log = sl.getLogger('app')

log.important('read this')

console.log(sl.logLevel) // => 700
console.log(sl.toLogLevelName(501)) // => 'important'
console.log(sl.toLogLevel('important')) // => 501
console.log(memory.getLogMessages()) // => [ 'read this' ]
```

The returned system has:

| Member | Returns |
| --- | --- |
| `logLevel` | the current level, read only |
| `getLogger(id, options?)` | the logger with that id |
| `getNonConsoleLogger(id, options?)` | a logger that skips console reporters |
| `toLogLevelName(level)` | the custom name for the number, else the standard name |
| `toLogLevel(name)` | the number for the name |

```ts
import { createMemoryLogReporter, createMemoryWithConsoleLogReporter, createStandardLog } from 'standard-log'

const consoleLike = createMemoryWithConsoleLogReporter()
const memory = createMemoryLogReporter()
const sl = createStandardLog({ reporters: [consoleLike, memory] })

sl.getNonConsoleLogger('audit').info('saved')

console.log(consoleLike.getLogMessages()) // => []
console.log(memory.getLogMessages()) // => [ 'saved' ]
```

### getLogger

```ts no-check
getLogger<N extends string>(id: string, options?: LoggerOptions): Logger<LogMethodNames | N>
```

Returns a logger from the global log system, creating that system if there is none.
`options` sets the logger's own `level`, and `writeTo` limits which reporters it writes to.
`ssf` is accepted and has no effect.

```ts
import { configGlobal, createMemoryLogReporter, getLogger, logLevels } from 'standard-log'

const audit = createMemoryLogReporter({ id: 'audit' })
const main = createMemoryLogReporter({ id: 'main' })
configGlobal({ reporters: [audit, main] })

getLogger('payments', { writeTo: 'audit' }).info('to one reporter id')
getLogger('http', { writeTo: /^ma/ }).info('to ids that match')
getLogger('jobs', { writeTo: id => id !== 'audit' }).info('to ids that pass')
getLogger('verbose', { level: logLevels.trace }).trace('own level')

console.log(audit.getLogMessages()) // => [ 'to one reporter id', 'own level' ]
console.log(main.getLogMessages()) // => [ 'to ids that match', 'to ids that pass', 'own level' ]
```

`writeTo` also accepts a reporter object. The logger then writes to that reporter only.

```ts
import { createMemoryLogReporter, createStandardLog } from 'standard-log'

const shared = createMemoryLogReporter()
const own = createMemoryLogReporter({ id: 'own' })
const sl = createStandardLog({ reporters: [shared] })

sl.getLogger('solo', { writeTo: own }).info('only here')

console.log(shared.getLogMessages()) // => []
console.log(own.getLogMessages()) // => [ 'only here' ]
```

### configGlobal

```ts no-check
configGlobal(options: Omit<StandardLogOptions, 'customLevels'>): void
```

Sets the level and reporters of the global log system. Loggers that already exist use the new reporters,
and the new level if they have none of their own.
From the second call on, it logs a warning under the logger `standard-log`.

```ts
import { configGlobal, createMemoryLogReporter, getLogger } from 'standard-log'

const log = getLogger('lib')
const memory = createMemoryLogReporter()

configGlobal({ reporters: [memory] })
log.info('first')
configGlobal({ reporters: [memory] })

console.log(memory.getLogMessagesWithLevel().map(m => m.slice(0, 40))) // => [ '(INFO) first', '(WARN) configGlobal() is being called mo' ]
```

### suppressLogs

```ts no-check
suppressLogs<R>(block: () => R, log: Logger, ...logs: Logger[]): R
```

Runs `block` with the given loggers turned off, then restores their levels. Returns what `block` returns.
The block must be synchronous and must not throw.

```ts
import { createMemoryLogReporter, createStandardLog, suppressLogs } from 'standard-log'

const memory = createMemoryLogReporter()
const log = createStandardLog({ reporters: [memory] }).getLogger('noisy')

const result = suppressLogs(() => {
	log.error('dropped')
	return 42
}, log)
log.info('kept')

console.log(result) // => 42
console.log(memory.getLogMessages()) // => [ 'kept' ]
```

## Loggers

A logger has one method for each level: `emergency`, `alert`, `critical`, `error`, `warn`, `notice`, `info`,
`debug`, `trace`, `planck`, plus your custom levels. It also has:

| Member | What it does |
| --- | --- |
| `id` | the logger name |
| `level` | its own level; `undefined` follows the log system |
| `count(...args)` | logs at `debug`, with a running number first |
| `on(level, fn)` | calls `fn` only when `level` would be written |
| `write(entry)` | sends a `LogEntry` to the reporters without checking the level |

```ts
import { createMemoryLogReporter, createStandardLog, logLevels } from 'standard-log'

const memory = createMemoryLogReporter()
const log = createStandardLog({ reporters: [memory] }).getLogger('job')

log.count('not written at level info')
log.level = logLevels.debug
log.count('step')
log.count('step')
log.on(logLevels.trace, () => 'expensive, not computed')
log.on('info', write => {
	write('computed')
})
log.on(logLevels.info, () => 'a returned string is logged')

console.log(memory.getLogMessagesWithLevel()) // => [ '(DEBUG) 1 step', '(DEBUG) 2 step', '(INFO) computed', '(INFO) a returned string is logged' ]
```

`fn` receives the log method for `level`, and the level in effect.

## Reporters

A reporter is an object with an `id`, a `formatter`, an optional `filter` and a `write(entry)` method.
Set `isConsoleReporter` for one that `getNonConsoleLogger()` should skip. You can write your own.

```ts
import { createStandardLog, type LogReporter } from 'standard-log'

const lines: string[] = []
const reporter: LogReporter<string> = {
	id: 'lines',
	formatter: entry => `${entry.id}: ${entry.args.join(' ')}`,
	write(entry) {
		lines.push(this.formatter(entry))
	}
}

createStandardLog({ reporters: [reporter] }).getLogger('api').warn('slow', 'request')

console.log(lines) // => [ 'api: slow request' ]
```

### createConsoleLogReporter

```ts no-check
createConsoleLogReporter(options?: ConsoleLogReporterOptions): ConsoleLogReporter
```

Returns a frozen reporter that writes to the console. `id` defaults to `console`.
The `formatter` returns the array of arguments for the console call.
An entry is dropped when `filter` returns `false`.

```ts
import { createConsoleLogReporter, createStandardLog } from 'standard-log'

const reporter = createConsoleLogReporter({
	formatter: ({ id, args }) => [`[${id}]`, ...args],
	filter: entry => !entry.args.includes('secret')
})
const log = createStandardLog({ reporters: [reporter] }).getLogger('web')

log.info('ready') // prints: [web] ready
log.info('secret')

console.log(reporter.id) // => 'console'
console.log(Object.isFrozen(reporter)) // => true
```

### createMemoryLogReporter

```ts no-check
createMemoryLogReporter(options?: LogReporterOptions<LogEntry>): MemoryLogReporter
```

Returns a frozen reporter that keeps entries in `logs`. `id` defaults to `memory`.

| Method | Returns |
| --- | --- |
| `getLogMessages()` | one string of arguments per entry |
| `getLogMessage()` | those strings joined by new lines |
| `getLogMessagesWithLevel()` | `(LEVEL) message` per entry |
| `getLogMessageWithLevel()` | those joined by new lines |
| `getLogMessagesWithIdAndLevel()` | `id (LEVEL) message` per entry |
| `emit()` | nothing; prints the stored entries to the console |

```ts
import { createMemoryLogReporter, createStandardLog } from 'standard-log'

const memory = createMemoryLogReporter()
const log = createStandardLog({ reporters: [memory] }).getLogger('cart')

log.info('added', { sku: 'a1' })
log.error('failed')

console.log(memory.getLogMessage()) // => "added { sku: 'a1' }\nfailed"
console.log(memory.getLogMessageWithLevel()) // => "(INFO) added { sku: 'a1' }\n(ERROR) failed"
console.log(memory.logs.map(entry => entry.level)) // => [ 700, 400 ]
memory.emit() // prints: failed
```

### createMemoryWithConsoleLogReporter

```ts no-check
createMemoryWithConsoleLogReporter(options?: LogReporterOptions<LogEntry>): MemoryLogReporter
```

Returns a memory reporter marked as a console reporter, with `id` `memory-with-console`.
It keeps entries and prints nothing.

```ts
import { createMemoryWithConsoleLogReporter, createStandardLog } from 'standard-log'

const reporter = createMemoryWithConsoleLogReporter()
createStandardLog({ reporters: [reporter] }).getLogger('x').error('kept, not printed')

console.log(reporter.id) // => 'memory-with-console'
console.log(reporter.isConsoleReporter) // => true
console.log(reporter.getLogMessages()) // => [ 'kept, not printed' ]
```

## Formatters and levels

### consoleFormatter

```ts no-check
consoleFormatter(entry: LogEntry): any[]
```

Returns the entry's arguments. It is the default of the console reporter.

```ts
import { consoleFormatter, logLevels } from 'standard-log'

const entry = { id: 'db', level: logLevels.warn, args: ['slow', 3], timestamp: new Date(0) }

console.log(consoleFormatter(entry)) // => [ 'slow', 3 ]
```

### plainLogFormatter

```ts no-check
plainLogFormatter(entry: LogEntry): any[]
```

Returns the time in ISO format, the logger id, the level name, then the arguments.

```ts
import { logLevels, plainLogFormatter } from 'standard-log'

const entry = { id: 'db', level: logLevels.warn, args: ['slow', 3], timestamp: new Date(0) }

console.log(plainLogFormatter(entry)) // => [ '1970-01-01T00:00:00.000Z', 'db', '(WARN)', 'slow', 3 ]
```

### createTimestampFormatter

```ts no-check
createTimestampFormatter(format: 'none' | 'iso' | 'elapsed'): (timestamp: Date) => string | undefined
```

`iso` formats the date, `none` returns `undefined`, and `elapsed` gives the time since the previous call,
written by [`ms`](https://github.com/vercel/ms). The first `elapsed` result is `0ms`.

```ts
import { createTimestampFormatter } from 'standard-log'

const elapsed = createTimestampFormatter('elapsed')

console.log(elapsed(new Date(0))) // => '0ms'
console.log(elapsed(new Date(1500))) // => '2s'
console.log(createTimestampFormatter('iso')(new Date(0))) // => '1970-01-01T00:00:00.000Z'
console.log(createTimestampFormatter('none')(new Date(0))) // => undefined
```

### formatLogLevel

```ts no-check
formatLogLevel(level: number): string
```

```ts
import { formatLogLevel } from 'standard-log'

console.log(formatLogLevel(400)) // => '(ERROR)'
console.log(formatLogLevel(550)) // => '(NOTICE)'
```

### logLevels

A lower number is more severe. A message is written when its level is at most the level in effect.

| Name | Value | Console method |
| --- | --- | --- |
| `none` | 0 | |
| `emergency` | 100 | `error` |
| `alert` | 200 | `error` |
| `critical` | 300 | `error` |
| `error` | 400 | `error` |
| `warn` | 500 | `warn` |
| `notice` | 600 | `info` |
| `info` | 700 | `info` |
| `debug` | 800 | `debug` |
| `trace` | 900 | `debug` |
| `planck` | `Infinity` | `debug` |
| `all` | `Infinity` | |

`DEFAULT_LOG_METHOD_NAMES` lists the ten method names.

```ts
import { DEFAULT_LOG_METHOD_NAMES, logLevels } from 'standard-log'

console.log(logLevels.all) // => Infinity
console.log(DEFAULT_LOG_METHOD_NAMES.length) // => 10
```

### toLogLevelName

```ts no-check
toLogLevelName(level: number): string
```

Returns the name of the first standard level at or above `level`.

```ts
import { toLogLevelName } from 'standard-log'

console.log(toLogLevelName(700)) // => 'info'
console.log(toLogLevelName(501)) // => 'notice'
console.log(toLogLevelName(0)) // => 'emergency'
console.log(toLogLevelName(901)) // => 'planck'
```

### toLogLevel

```ts no-check
toLogLevel(name: string): number | undefined
```

Ignores case. Returns `undefined` for an unknown name.

```ts
import { toLogLevel } from 'standard-log'

console.log(toLogLevel('INFO')) // => 700
console.log(toLogLevel('none')) // => 0
console.log(toLogLevel('loud')) // => undefined
```

### toConsoleMethod

```ts no-check
toConsoleMethod(level: number): 'debug' | 'error' | 'warn' | 'info'
```

```ts
import { toConsoleMethod } from 'standard-log'

console.log(toConsoleMethod(400)) // => 'error'
console.log(toConsoleMethod(501)) // => 'info'
console.log(toConsoleMethod(701)) // => 'debug'
console.log(toConsoleMethod(0)) // => 'debug'
```

### toMessageWithLevel

```ts no-check
toMessageWithLevel(logs: LogEntry[]): string
```

Joins entries as `(LEVEL) message` lines. It is what `getLogMessageWithLevel()` uses.
It replaces object arguments in the entries you pass, as [the memory reporter does](/standard-log/behavior/#memory-reporter).

```ts
import { logLevels, toMessageWithLevel } from 'standard-log'

const entry = { id: 'a', level: logLevels.info, args: ['hi', { n: 1 }], timestamp: new Date(0) }

console.log(toMessageWithLevel([entry])) // => '(INFO) hi { n: 1 }'
console.log(entry.args) // => [ 'hi', '{ n: 1 }' ]
```

## Testing

### createStandardLogForTest

```ts no-check
// from 'standard-log/testing'
createStandardLogForTest<N extends string>(
	options?: StandardLogOptions<N> & { emitLog?: boolean }
): StandardLog<N> & { reporter: MemoryLogReporter }
```

Returns a log system at level `debug` with a memory reporter in `reporter`.
`emitLog: true` also prints to the console. It does not become the global log system.
Pass a new options object each time: the function writes into the one you give it.

```ts
import { createStandardLogForTest } from 'standard-log/testing'

function greet(log: { info(message: string): void }) {
	log.info('hello')
}

const sl = createStandardLogForTest()
greet(sl.getLogger('greet'))

console.log(sl.logLevel) // => 800
console.log(sl.reporter.getLogMessagesWithLevel()) // => [ '(INFO) hello' ]
```

## Errors

`StandardLogError` and `InvalidId` are deprecated. The library has not thrown them since version 11.2.0.

```ts
import { InvalidId, StandardLogError } from 'standard-log'

const error = new InvalidId('a b')

console.log(error instanceof StandardLogError) // => true
console.log(error.id) // => 'a b'
console.log(new StandardLogError('broken').message) // => 'broken'
```

## Types

```ts no-check
interface LogEntry {
	id: string
	level: number
	args: any[]
	timestamp: Date
}

interface LoggerOptions {
	level?: number
	writeTo?: LogReporter | ReporterFilter
	ssf?: (...args: any[]) => any // has no effect
}

type ReporterFilter = string | RegExp | ((reporterId: string) => boolean)
type LogFormatter<T = any[]> = (entry: LogEntry) => T
type LogFilter = (entry: LogEntry) => boolean
type LogMethod = (...args: any[]) => void
type LogFunction = (log: LogMethod, logLevel: number) => string | undefined | void
type TimestampFormat = 'none' | 'iso' | 'elapsed'

interface LogReporter<T = any> {
	readonly id: string
	readonly formatter: LogFormatter<T>
	readonly filter?: LogFilter
	readonly isConsoleReporter?: boolean
	write(entry: LogEntry): void
}
```

The package also exports `StandardLog`, `StandardLogOptions`, `StandardLogInstance`, `Logger`, `LogLevel`,
`LogLevelEntry`, `LogMethodNames`, `GetLogger`, `ConsoleLike`, `LogReporterOptions`, `ConsoleLogReporter`,
`ConsoleLogFormatter`, `ConsoleLogReporterOptions`, `MemoryLogReporter` and `MemoryLogFormatter`.
