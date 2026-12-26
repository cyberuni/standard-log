---
title: standard-log-color
description: A console reporter that colors the logger name.
---

```sh
npm install standard-log standard-log-color
```

```ts
import { createStandardLog } from 'standard-log'
import { createColorLogReporter } from 'standard-log-color'

const sl = createStandardLog({ reporters: [createColorLogReporter()] })
sl.getLogger('my-app').info('with color')
```

On Node it formats with ANSI codes. A bundler that reads the `browser` field gets the CSS version,
for the browser console. The browser version was not run in a browser for this page; `createCssFormatter()` was run on Node.

## createColorLogReporter

```ts no-check
createColorLogReporter(options?: ColorLogReporterOptions): ConsoleLogReporter
```

Returns a console reporter. It takes the options of `createConsoleLogReporter()`, plus
`cssFormatterOptions`, which only the browser version reads.

```ts
import { createAnsiFormatter, createColorLogReporter } from 'standard-log-color'

const reporter = createColorLogReporter({ formatter: createAnsiFormatter({ timestamp: 'iso' }) })

console.log(reporter.id) // => 'console'
console.log(reporter.isConsoleReporter) // => true
```

## createAnsiFormatter

```ts no-check
createAnsiFormatter(options?: { timestamp: 'none' | 'iso' | 'elapsed' }): (entry: LogEntry) => any[]
```

Returns a formatter that puts the logger id first, then the arguments, then the time if asked.
Each new id gets the next of 28 styles. The examples here ran with `FORCE_COLOR=1`.

```ts
import { createAnsiFormatter } from 'standard-log-color'

const format = createAnsiFormatter({ timestamp: 'iso' })
const entry = { id: 'db', level: 700, args: ['ready'], timestamp: new Date(0) }

console.log(format(entry)) // => [ '\x1B[37;41m db \x1B[0m', 'ready', '1970-01-01T00:00:00.000Z' ]
```

:::caution
At `warn` and above, every argument is turned into a colored string, so an object prints as `[object Object]`.
This happens even where color is off.
:::

```ts
import { createAnsiFormatter } from 'standard-log-color'

const entry = { id: 'db', level: 500, args: [{ retries: 3 }], timestamp: new Date(0) }

console.log(createAnsiFormatter()(entry)[1]) // => '\x1B[33m[object Object]\x1B[0m'
```

## createCssFormatter

```ts no-check
createCssFormatter(options?: CssFormatterOptions): (entry: LogEntry) => any[]
```

Returns a formatter for `%c` styling in a browser console.

| Option | Default | Meaning |
| --- | --- | --- |
| `maxColor` | `20` | size of the palette; 9 or more |
| `timestamp` | `'none'` | `'none'`, `'iso'` or `'elapsed'` |
| `style` | `'padding: 2px; line-height: 1rem;'` | CSS placed before the colors |

If the first argument contains `%c`, it is joined to the id so your own styles apply.

```ts
import { createCssFormatter } from 'standard-log-color'

const format = createCssFormatter()
const entry = { id: 'db', level: 700, args: ['%c ready', 'color: red'], timestamp: new Date(0) }

console.log(format(entry)) // => [ '%c db %c ready', 'padding: 2px; line-height: 1rem;background: #96005a;border: 1px solid #76003a;color: #ffffff;', 'color: red' ]
createCssFormatter({ maxColor: 8 }) // => throws Error
```

:::caution
One formatter handles at most `maxColor` different ids. The next new id makes it throw a `TypeError`,
so with the default the 21st logger name throws. With the default, those first 20 ids also share only 3 colors.
:::

```ts
import { createCssFormatter } from 'standard-log-color'

const format = createCssFormatter()
const entry = (n: number) => ({ id: `logger-${n}`, level: 700, args: [], timestamp: new Date(0) })
const styles = new Set<string>()
for (let n = 1; n <= 20; n++) styles.add(String(format(entry(n))[1]))
console.log(styles.size) // => 3

format(entry(21)) // => throws TypeError
```

## wrapAnsi

```ts no-check
wrapAnsi(text: string, codes: number[]): string
```

Wraps `text` in the ANSI escape for `codes`, followed by the reset code.

```ts
import { ANSI_BRIGHT, ANSI_FOREGROUND, ANSI_RED, wrapAnsi } from 'standard-log-color'

console.log(wrapAnsi('hi', [ANSI_FOREGROUND + ANSI_RED, ANSI_BRIGHT])) // => '\x1B[31;1mhi\x1B[0m'
```

The package exports these constants for the codes:

| Constant | Value |
| --- | --- |
| `ANSI_BLACK`, `ANSI_RED`, `ANSI_GREEN`, `ANSI_YELLOW` | 0, 1, 2, 3 |
| `ANSI_BLUE`, `ANSI_MAGENTA`, `ANSI_CYAN`, `ANSI_WHITE` | 4, 5, 6, 7 |
| `ANSI_FOREGROUND`, `ANSI_BACKGROUND` | 30, 40 |
| `ANSI_BRIGHT`, `ANSI_UNDERSCORE` | 1, 4 |
