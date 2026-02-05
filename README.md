# askly

A tiny, modern prompts library for Node.js CLI applications. Zero dependencies, TypeScript-first, and delightfully simple.

## Why askly?

- **Zero dependencies** - Only Node.js built-ins
- **Tiny** - Under 5KB minified
- **Modern** - ES modules, async/await, Node 18+
- **TypeScript-first** - Full type inference
- **Cancel-safe** - Proper Ctrl+C handling

## Install

```bash
npm install askly
```

## Usage

```typescript
import { text, confirm, select, multiselect, password, number, isCancel } from 'askly';

// Text input
const name = await text({
  message: 'What is your name?',
  placeholder: 'Enter your name',
  validate: (value) => value.length < 2 ? 'Name too short' : true
});

if (isCancel(name)) process.exit(0);

// Confirm
const proceed = await confirm({
  message: 'Continue?',
  default: true
});

// Select (single choice)
const color = await select({
  message: 'Pick a color',
  options: [
    { value: 'red', label: 'Red', hint: 'like fire' },
    { value: 'blue', label: 'Blue' },
    { value: 'green', label: 'Green' }
  ]
});

// Or with simple values
const fruit = await select({
  message: 'Pick a fruit',
  options: ['apple', 'banana', 'cherry']
});

// Multiselect
const toppings = await multiselect({
  message: 'Choose toppings',
  options: ['cheese', 'pepperoni', 'mushrooms', 'olives'],
  required: true
});

// Password (hidden input)
const secret = await password({
  message: 'Enter password',
  mask: '*'
});

// Number with validation
const age = await number({
  message: 'Your age?',
  min: 0,
  max: 150
});
```

## Group Prompts

Run multiple prompts with shared cancellation handling:

```typescript
import { group, text, confirm, isCancel } from 'askly';

const result = await group({
  name: () => text({ message: 'Name?' }),
  email: () => text({ message: 'Email?' }),
  subscribe: () => confirm({ message: 'Subscribe to newsletter?' })
}, {
  onCancel: () => {
    console.log('Cancelled!');
    process.exit(0);
  }
});

if (!isCancel(result)) {
  console.log(result.name, result.email, result.subscribe);
}
```

## API

### `text(options)`
- `message` - The prompt message
- `placeholder` - Optional placeholder text
- `default` - Default value
- `validate` - Validation function returning `true` or error message

### `password(options)`
- `message` - The prompt message
- `mask` - Character to display (default: `*`)
- `validate` - Validation function

### `confirm(options)`
- `message` - The prompt message
- `default` - Default value (default: `true`)

### `select(options)`
- `message` - The prompt message
- `options` - Array of `{ value, label, hint? }` or simple values

### `multiselect(options)`
- `message` - The prompt message
- `options` - Array of `{ value, label }` or simple values
- `required` - Require at least one selection

### `number(options)`
- `message` - The prompt message
- `min` - Minimum value
- `max` - Maximum value
- `default` - Default value
- `validate` - Validation function

### `group(prompts, options)`
- `prompts` - Object of prompt functions
- `options.onCancel` - Called when user cancels

### `isCancel(value)`
Check if a prompt was cancelled (Ctrl+C).

## Comparison

| Feature | askly | inquirer | prompts | @clack/prompts |
|---------|-------|----------|---------|----------------|
| Zero deps | ✅ | ❌ | ❌ | ❌ |
| Size | ~5KB | ~200KB+ | ~20KB | ~15KB |
| TypeScript | ✅ | ✅ | ⚠️ | ✅ |
| ESM | ✅ | ✅ | ⚠️ | ✅ |
| Node 18+ only | ✅ | ❌ | ❌ | ❌ |

## License

MIT

---

If you find this useful, consider supporting my work:

<a href="https://www.buymeacoffee.com/willzhangfly" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" style="height: 60px !important;width: 217px !important;" ></a>
