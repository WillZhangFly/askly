import * as readline from 'node:readline';
import { stdin, stdout } from 'node:process';

// Cancel symbol for detecting user cancellation
const CANCEL = Symbol('cancel');

export type Cancel = typeof CANCEL;

export function isCancel(value: unknown): value is Cancel {
  return value === CANCEL;
}

// ANSI escape codes
const ESC = '\x1b[';
const HIDE_CURSOR = `${ESC}?25l`;
const SHOW_CURSOR = `${ESC}?25h`;
const CLEAR_LINE = `${ESC}2K\r`;
const MOVE_UP = `${ESC}1A`;
const BOLD = `${ESC}1m`;
const DIM = `${ESC}2m`;
const RESET = `${ESC}0m`;
const CYAN = `${ESC}36m`;
const GREEN = `${ESC}32m`;
const YELLOW = `${ESC}33m`;

// Utility to create readline interface
function createInterface(): readline.Interface {
  return readline.createInterface({
    input: stdin,
    output: stdout,
    terminal: true,
  });
}

// Base options shared by all prompts
interface BaseOptions {
  message: string;
  default?: unknown;
}

// Text prompt
export interface TextOptions extends BaseOptions {
  placeholder?: string;
  validate?: (value: string) => string | true | Promise<string | true>;
}

export async function text(options: TextOptions): Promise<string | Cancel> {
  const { message, placeholder, validate } = options;
  const defaultValue = options.default as string | undefined;

  const rl = createInterface();

  return new Promise((resolve) => {
    const prompt = `${CYAN}?${RESET} ${BOLD}${message}${RESET}${defaultValue ? ` ${DIM}(${defaultValue})${RESET}` : ''}${placeholder ? ` ${DIM}${placeholder}${RESET}` : ''} `;

    const cleanup = () => {
      rl.close();
    };

    rl.on('close', () => {
      resolve(CANCEL);
    });

    const ask = () => {
      rl.question(prompt, async (answer) => {
        const value = answer || defaultValue || '';

        if (validate) {
          const result = await validate(value);
          if (result !== true) {
            stdout.write(`${YELLOW}  ${result}${RESET}\n`);
            ask();
            return;
          }
        }

        cleanup();
        rl.removeAllListeners('close');
        resolve(value);
      });
    };

    ask();
  });
}

// Password prompt (hidden input)
export interface PasswordOptions extends BaseOptions {
  mask?: string;
  validate?: (value: string) => string | true | Promise<string | true>;
}

export async function password(options: PasswordOptions): Promise<string | Cancel> {
  const { message, mask = '*', validate } = options;

  return new Promise((resolve) => {
    const rl = createInterface();
    const prompt = `${CYAN}?${RESET} ${BOLD}${message}${RESET} `;

    stdout.write(prompt);

    let value = '';

    if (stdin.isTTY) {
      stdin.setRawMode(true);
    }
    stdin.resume();

    const cleanup = () => {
      if (stdin.isTTY) {
        stdin.setRawMode(false);
      }
      rl.close();
    };

    const onData = async (key: Buffer) => {
      const char = key.toString();

      // Ctrl+C or Ctrl+D
      if (char === '\x03' || char === '\x04') {
        stdout.write('\n');
        cleanup();
        stdin.removeListener('data', onData);
        resolve(CANCEL);
        return;
      }

      // Enter
      if (char === '\r' || char === '\n') {
        stdout.write('\n');
        stdin.removeListener('data', onData);

        if (validate) {
          const result = await validate(value);
          if (result !== true) {
            stdout.write(`${YELLOW}  ${result}${RESET}\n`);
            value = '';
            stdout.write(prompt);
            stdin.on('data', onData);
            return;
          }
        }

        cleanup();
        resolve(value);
        return;
      }

      // Backspace
      if (char === '\x7f' || char === '\b') {
        if (value.length > 0) {
          value = value.slice(0, -1);
          stdout.write('\b \b');
        }
        return;
      }

      // Regular character
      if (char.length === 1 && char >= ' ') {
        value += char;
        stdout.write(mask || '');
      }
    };

    stdin.on('data', onData);
  });
}

// Confirm prompt
export interface ConfirmOptions extends BaseOptions {
  default?: boolean;
}

export async function confirm(options: ConfirmOptions): Promise<boolean | Cancel> {
  const { message } = options;
  const defaultValue = options.default ?? true;

  const rl = createInterface();
  const hint = defaultValue ? 'Y/n' : 'y/N';
  const prompt = `${CYAN}?${RESET} ${BOLD}${message}${RESET} ${DIM}(${hint})${RESET} `;

  return new Promise((resolve) => {
    rl.on('close', () => {
      resolve(CANCEL);
    });

    rl.question(prompt, (answer) => {
      rl.close();
      rl.removeAllListeners('close');

      const normalized = answer.toLowerCase().trim();

      if (normalized === '') {
        resolve(defaultValue);
      } else if (normalized === 'y' || normalized === 'yes') {
        resolve(true);
      } else {
        resolve(false);
      }
    });
  });
}

// Select prompt
export interface SelectOption<T> {
  value: T;
  label: string;
  hint?: string;
}

export interface SelectOptions<T> {
  message: string;
  options: SelectOption<T>[] | T[];
}

export async function select<T>(options: SelectOptions<T>): Promise<T | Cancel> {
  const { message } = options;
  const items = normalizeOptions(options.options);

  return new Promise((resolve) => {
    let cursor = 0;

    if (stdin.isTTY) {
      stdin.setRawMode(true);
    }
    stdin.resume();
    stdout.write(HIDE_CURSOR);

    const render = () => {
      // Clear previous render
      for (let i = 0; i < items.length; i++) {
        stdout.write(MOVE_UP + CLEAR_LINE);
      }
      stdout.write(CLEAR_LINE);

      // Header
      stdout.write(`${CYAN}?${RESET} ${BOLD}${message}${RESET}\n`);

      // Options
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const isSelected = i === cursor;
        const prefix = isSelected ? `${GREEN}❯${RESET}` : ' ';
        const label = isSelected ? `${GREEN}${item.label}${RESET}` : item.label;
        const hint = item.hint ? ` ${DIM}${item.hint}${RESET}` : '';
        stdout.write(`${prefix} ${label}${hint}\n`);
      }
    };

    // Initial render
    stdout.write(`${CYAN}?${RESET} ${BOLD}${message}${RESET}\n`);
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const isSelected = i === cursor;
      const prefix = isSelected ? `${GREEN}❯${RESET}` : ' ';
      const label = isSelected ? `${GREEN}${item.label}${RESET}` : item.label;
      const hint = item.hint ? ` ${DIM}${item.hint}${RESET}` : '';
      stdout.write(`${prefix} ${label}${hint}\n`);
    }

    const cleanup = () => {
      if (stdin.isTTY) {
        stdin.setRawMode(false);
      }
      stdout.write(SHOW_CURSOR);
    };

    const onKeypress = (key: Buffer) => {
      const char = key.toString();

      // Ctrl+C
      if (char === '\x03') {
        cleanup();
        stdin.removeListener('data', onKeypress);
        stdout.write('\n');
        resolve(CANCEL);
        return;
      }

      // Enter
      if (char === '\r' || char === '\n') {
        cleanup();
        stdin.removeListener('data', onKeypress);
        // Clear the options display
        for (let i = 0; i < items.length; i++) {
          stdout.write(MOVE_UP + CLEAR_LINE);
        }
        stdout.write(CLEAR_LINE);
        stdout.write(`${CYAN}?${RESET} ${BOLD}${message}${RESET} ${GREEN}${items[cursor].label}${RESET}\n`);
        resolve(items[cursor].value);
        return;
      }

      // Arrow keys (escape sequences)
      if (char === '\x1b[A' || char === 'k') { // Up
        cursor = cursor > 0 ? cursor - 1 : items.length - 1;
        render();
      } else if (char === '\x1b[B' || char === 'j') { // Down
        cursor = cursor < items.length - 1 ? cursor + 1 : 0;
        render();
      }
    };

    stdin.on('data', onKeypress);
  });
}

// Multiselect prompt
export interface MultiselectOptions<T> {
  message: string;
  options: SelectOption<T>[] | T[];
  required?: boolean;
}

export async function multiselect<T>(options: MultiselectOptions<T>): Promise<T[] | Cancel> {
  const { message, required = false } = options;
  const items = normalizeOptions(options.options);

  return new Promise((resolve) => {
    let cursor = 0;
    const selected = new Set<number>();

    if (stdin.isTTY) {
      stdin.setRawMode(true);
    }
    stdin.resume();
    stdout.write(HIDE_CURSOR);

    const render = () => {
      // Clear previous render
      for (let i = 0; i < items.length; i++) {
        stdout.write(MOVE_UP + CLEAR_LINE);
      }
      stdout.write(CLEAR_LINE);

      // Header
      stdout.write(`${CYAN}?${RESET} ${BOLD}${message}${RESET} ${DIM}(space to select, enter to confirm)${RESET}\n`);

      // Options
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const isActive = i === cursor;
        const isSelected = selected.has(i);
        const checkbox = isSelected ? `${GREEN}◉${RESET}` : `${DIM}○${RESET}`;
        const prefix = isActive ? `${GREEN}❯${RESET}` : ' ';
        const label = isActive ? `${GREEN}${item.label}${RESET}` : item.label;
        stdout.write(`${prefix} ${checkbox} ${label}\n`);
      }
    };

    // Initial render
    stdout.write(`${CYAN}?${RESET} ${BOLD}${message}${RESET} ${DIM}(space to select, enter to confirm)${RESET}\n`);
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const isActive = i === cursor;
      const isSelected = selected.has(i);
      const checkbox = isSelected ? `${GREEN}◉${RESET}` : `${DIM}○${RESET}`;
      const prefix = isActive ? `${GREEN}❯${RESET}` : ' ';
      const label = isActive ? `${GREEN}${item.label}${RESET}` : item.label;
      stdout.write(`${prefix} ${checkbox} ${label}\n`);
    }

    const cleanup = () => {
      if (stdin.isTTY) {
        stdin.setRawMode(false);
      }
      stdout.write(SHOW_CURSOR);
    };

    const onKeypress = (key: Buffer) => {
      const char = key.toString();

      // Ctrl+C
      if (char === '\x03') {
        cleanup();
        stdin.removeListener('data', onKeypress);
        stdout.write('\n');
        resolve(CANCEL);
        return;
      }

      // Space - toggle selection
      if (char === ' ') {
        if (selected.has(cursor)) {
          selected.delete(cursor);
        } else {
          selected.add(cursor);
        }
        render();
        return;
      }

      // Enter - confirm
      if (char === '\r' || char === '\n') {
        if (required && selected.size === 0) {
          return; // Don't allow empty selection if required
        }

        cleanup();
        stdin.removeListener('data', onKeypress);

        // Clear and show final state
        for (let i = 0; i < items.length; i++) {
          stdout.write(MOVE_UP + CLEAR_LINE);
        }
        stdout.write(CLEAR_LINE);

        const selectedLabels = Array.from(selected)
          .map((i) => items[i].label)
          .join(', ');
        stdout.write(`${CYAN}?${RESET} ${BOLD}${message}${RESET} ${GREEN}${selectedLabels || 'none'}${RESET}\n`);

        resolve(Array.from(selected).map((i) => items[i].value));
        return;
      }

      // Arrow keys
      if (char === '\x1b[A' || char === 'k') { // Up
        cursor = cursor > 0 ? cursor - 1 : items.length - 1;
        render();
      } else if (char === '\x1b[B' || char === 'j') { // Down
        cursor = cursor < items.length - 1 ? cursor + 1 : 0;
        render();
      }
    };

    stdin.on('data', onKeypress);
  });
}

// Number prompt
export interface NumberOptions extends BaseOptions {
  min?: number;
  max?: number;
  default?: number;
  validate?: (value: number) => string | true | Promise<string | true>;
}

export async function number(options: NumberOptions): Promise<number | Cancel> {
  const { message, min, max, validate } = options;
  const defaultValue = options.default;

  const result = await text({
    message,
    default: defaultValue?.toString(),
    validate: async (input) => {
      const num = parseFloat(input);

      if (isNaN(num)) {
        return 'Please enter a valid number';
      }

      if (min !== undefined && num < min) {
        return `Number must be at least ${min}`;
      }

      if (max !== undefined && num > max) {
        return `Number must be at most ${max}`;
      }

      if (validate) {
        return validate(num);
      }

      return true;
    },
  });

  if (isCancel(result)) {
    return CANCEL;
  }

  return parseFloat(result);
}

// Helper to normalize options array
function normalizeOptions<T>(options: SelectOption<T>[] | T[]): SelectOption<T>[] {
  return options.map((opt) => {
    if (typeof opt === 'object' && opt !== null && 'value' in opt && 'label' in opt) {
      return opt as SelectOption<T>;
    }
    return { value: opt, label: String(opt) } as SelectOption<T>;
  });
}

// Group prompts with shared cancellation
export async function group<T extends Record<string, unknown>>(
  prompts: { [K in keyof T]: () => Promise<T[K] | Cancel> },
  options?: { onCancel?: () => void }
): Promise<T | Cancel> {
  const result = {} as T;

  for (const [key, prompt] of Object.entries(prompts)) {
    const value = await (prompt as () => Promise<unknown>)();

    if (isCancel(value)) {
      options?.onCancel?.();
      return CANCEL;
    }

    (result as Record<string, unknown>)[key] = value;
  }

  return result;
}
