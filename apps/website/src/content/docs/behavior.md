---
title: Behavior and limits
description: The global log system, levels, reporters and the other edge cases of standard-log.
---

This page describes version 13.3.3.

## The global log system

There is one global log system. It is the first one made, whether by `createStandardLog()` or by `getLogger()`.
So a system you meant to keep to yourself can become the global one, and `configGlobal()` then changes it.

```ts
import { configGlobal, createMemoryLogReporter, createStandardLog, getLogger } from 'standard-log'

const mine = createMemoryLogReporter()
const sl = createStandardLog({ reporters: [mine] })

getLogger('other').info('from getLogger')
console.log(mine.getLogMessages()) // => [ 'from getLogger' ]

const theirs = createMemoryLogReporter()
configGlobal({ reporters: [theirs] })
sl.getLogger('app').info('from my system')
console.log(theirs.getLogMessages()) // => [ 'from my system' ]
```

- The ES module build and the CommonJS build each keep their own global system. A program that both
  `import`s and `require`s `standard-log` has two.
- Once the global system exists, `configGlobal({ logLevel: logLevels.none })` is ignored, because `0` reads as not set.

```ts
import { configGlobal, createMemoryLogReporter, getLogger, logLevels } from 'standard-log'

const log = getLogger('app')
const memory = createMemoryLogReporter()
configGlobal({ reporters: [memory], logLevel: logLevels.none })
log.info('still written')

console.log(memory.getLogMessages()) // => [ 'still written' ]
```

## Options

`logLevel: undefined` is not the same as leaving `logLevel` out. It turns every message off.

```ts
import { createMemoryLogReporter, createStandardLog } from 'standard-log'

const memory = createMemoryLogReporter()
const sl = createStandardLog({ reporters: [memory], logLevel: undefined })
sl.getLogger('app').emergency('lost')

console.log(sl.logLevel) // => undefined
console.log(memory.getLogMessages()) // => []
```

## Logger ids

A logger is cached under the id you pass. Options given on a later call are ignored.

Some characters in an id are replaced with `-`: `` ` ~ ! # $ % ^ & * ( ) = + [ ] { } , | < > ? ``.
Two ids that differ only in those characters give two loggers with the same name.

```ts
import { createStandardLog, logLevels } from 'standard-log'

const sl = createStandardLog({ reporters: [] })

const first = sl.getLogger('a(b', { level: logLevels.error })
console.log(sl.getLogger('a(b', { level: logLevels.trace }).level) // => 400
console.log(first.id) // => 'a-b'
console.log(sl.getLogger('a-b') === first) // => false
```

## Levels

- `planck` messages are written only when the level is `Infinity` (`logLevels.all`).
- `on(logLevels.none, fn)` always calls `fn`, and writes its result as an `emergency`.
- `on()` with a number between two levels uses the method of the next level up.
  `on(450, …)` logs through `warn`, so at level 450 `fn` runs and nothing is written.
- `write(entry)` does not check the level.

```ts
import { createMemoryLogReporter, createStandardLog, logLevels } from 'standard-log'

const memory = createMemoryLogReporter()
const log = createStandardLog({ reporters: [memory], logLevel: 450 }).getLogger('app')

log.on(450, () => 'runs, but is dropped')
log.on(logLevels.none, () => 'written as emergency')
log.write({ id: 'raw', level: logLevels.debug, args: ['written anyway'], timestamp: new Date() })

console.log(memory.getLogMessagesWithIdAndLevel()) // => [ 'app (EMERGENCY) written as emergency', 'raw (DEBUG) written anyway' ]
```

## Custom levels

A custom level named like a built-in level, `count` or `on` makes `getLogger()` throw.

```ts
import { createStandardLog } from 'standard-log'

const sl = createStandardLog({ reporters: [], customLevels: { info: 1 } })

sl.getLogger('app') // => throws TypeError
```

Formatters and the memory reporter name a custom level after the next standard level
([issue #288](https://github.com/cyberuni/standard-log/issues/288)).

```ts
import { createMemoryLogReporter, createStandardLog } from 'standard-log'

const memory = createMemoryLogReporter()
const sl = createStandardLog({ reporters: [memory], customLevels: { important: 501 } })
sl.getLogger('app').important('hi')

console.log(memory.getLogMessagesWithLevel()) // => [ '(NOTICE) hi' ]
```

In TypeScript, `toLogLevel()` on a system with custom levels accepts only the custom names.

## Reporters

An error thrown by a reporter reaches the log call, and the reporters after it get nothing.

```ts
import { createMemoryLogReporter, createStandardLog } from 'standard-log'

const broken = {
	id: 'broken',
	formatter: () => [],
	write() {
		throw new RangeError('disk full')
	}
}
const memory = createMemoryLogReporter()
const log = createStandardLog({ reporters: [broken, memory] }).getLogger('app')

log.info('hi') // => throws RangeError
console.log(memory.logs.length) // => 0
```

A reporter with an empty `id` makes `createStandardLog()` log a `critical` message.

`getNonConsoleLogger()` returns a silent logger, with no `id`, when every reporter is a console reporter.
It also returns a silent logger, and logs a warning, for an id already used by `getLogger()`.
Reporters set later by `configGlobal()` do not change which reporters it uses.

The console reporter prints your arguments only: no level, id or time.
It keeps the console methods that existed when the first console reporter was made, so replacing
`console.info` afterwards does not capture its output.

```ts
import { createConsoleLogReporter } from 'standard-log'

const reporter = createConsoleLogReporter()
const original = console.info
let captured = 0
console.info = () => {
	captured++
}
reporter.write({ id: 'a', level: 700, args: ['still printed'], timestamp: new Date() }) // prints: still printed
console.info = original

console.log(captured) // => 0
```

## suppressLogs

`suppressLogs()` restores the levels as soon as `block` returns. Code after an `await` logs normally.
If `block` throws, the levels are never restored.

```ts
import { createStandardLog, suppressLogs } from 'standard-log'

const log = createStandardLog({ reporters: [] }).getLogger('app')

suppressLogs(() => {
	throw new Error('boom')
}, log) // => throws Error
console.log(log.level) // => 0
```

## Memory reporter

The memory reporter stores the entry itself, so an object you log can still change afterwards.

On Node, reading messages replaces each object argument in the stored entry with its `util.inspect` text.
Other reporters that kept the same entry see the change.

`null` and `undefined` arguments show as empty text. A symbol argument makes the `getLogMessage` methods throw.

```ts
import { createMemoryLogReporter, createStandardLog } from 'standard-log'

const a = createMemoryLogReporter({ id: 'a' })
const b = createMemoryLogReporter({ id: 'b' })
const log = createStandardLog({ reporters: [a, b] }).getLogger('app')

log.info({ n: 1 }, null)
a.getLogMessage()
console.log(b.logs[0]?.args) // => [ '{ n: 1 }', null ]
console.log(a.getLogMessage()) // => '{ n: 1 } '

log.info(Symbol('s'))
a.getLogMessage() // => throws TypeError
```
