import readline from 'node:readline';

// Asks one question in the terminal. With `hidden`, the answer shows as stars.
export function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (text) => {
        if (text.includes(question)) process.stdout.write(question + '*'.repeat(rl.line.length));
        else if (/^[\r\n]+$/.test(text)) process.stdout.write(text);
        else process.stdout.write('*'.repeat(text.length));
      };
    }
    rl.on('SIGINT', () => {
      process.stdout.write('\nStopped. Nothing was changed.\n');
      process.exit(1);
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

export async function askUntil(question, problemWith, options) {
  for (;;) {
    const answer = await ask(question, options);
    const problem = problemWith(answer);
    if (!problem) return answer;
    console.log(`  ${problem}`);
  }
}
