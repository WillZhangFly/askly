import { text, confirm, select, multiselect, password, number, group, isCancel } from './src/index.js';

async function main() {
  console.log('\n🎯 askly demo\n');

  // Text input
  const name = await text({
    message: 'What is your name?',
    validate: (v) => (v.length < 2 ? 'Too short!' : true),
  });

  if (isCancel(name)) {
    console.log('Cancelled!');
    return;
  }

  // Confirm
  const proceed = await confirm({
    message: 'Continue with the demo?',
    default: true,
  });

  if (isCancel(proceed) || !proceed) {
    console.log('Goodbye!');
    return;
  }

  // Select
  const color = await select({
    message: 'Pick your favorite color',
    options: [
      { value: 'red', label: 'Red', hint: 'passionate' },
      { value: 'blue', label: 'Blue', hint: 'calm' },
      { value: 'green', label: 'Green', hint: 'natural' },
    ],
  });

  if (isCancel(color)) return;

  // Multiselect
  const features = await multiselect({
    message: 'Select features',
    options: ['TypeScript', 'ESM', 'Zero deps', 'Tiny'],
  });

  if (isCancel(features)) return;

  // Number
  const age = await number({
    message: 'Your age?',
    min: 0,
    max: 150,
  });

  if (isCancel(age)) return;

  // Password
  const secret = await password({
    message: 'Enter a secret',
  });

  if (isCancel(secret)) return;

  console.log('\n✅ Results:');
  console.log({ name, proceed, color, features, age, secretLength: secret.length });
}

main().catch(console.error);
