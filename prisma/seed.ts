// prisma/seed.ts
// Creates a cash register for every location (payments, expenses and revenues
// need one), and the first ADMIN account, so a fresh database has someone who
// can log in. Every later account is created by an admin through the invite
// flow.
//
//   npm run seed -- --email admin@example.com --first-name Ana \
//     --last-name Admin --location <LOCATION>
//
// Without the admin flags it only creates the missing cash registers — for a
// database that already has an admin, or after adding a Location value:
//
//   npm run seed
//
// The password is asked for in the terminal (hidden), or read from
// SEED_ADMIN_PASSWORD where there is no terminal (e.g. a deploy shell).
import 'reflect-metadata';
import { parseArgs } from 'node:util';
import { hash } from 'argon2';
import { isEmail } from 'class-validator';
import { PrismaService } from '../src/prisma.service.js';
import { Location, Role } from '../src/generated/prisma/enums.js';

// same rule as SetupPasswordDto / ChangePasswordDto
const MIN_PASSWORD_LENGTH = 8;

/** An expected refusal: printed as a plain message, no stack trace. */
class SeedError extends Error {}

type AdminArgs = {
  email: string;
  firstName: string;
  lastName: string;
  location: Location;
};

/** The admin to create, or null when no admin flags were given. */
function readArgs(): AdminArgs | null {
  let values: Record<string, string | undefined>;
  try {
    ({ values } = parseArgs({
      options: {
        email: { type: 'string' },
        'first-name': { type: 'string' },
        'last-name': { type: 'string' },
        location: { type: 'string' },
      },
    }));
  } catch (error) {
    throw new SeedError((error as Error).message);
  }

  const required = ['email', 'first-name', 'last-name', 'location'];
  // no admin flags at all: only the cash registers
  if (required.every((name) => values[name] === undefined)) return null;

  const missing = required.filter((name) => !values[name]?.trim());
  if (missing.length)
    throw new SeedError(
      `Missing ${missing.map((name) => `--${name}`).join(', ')}.\n` +
        '  Usage: npm run seed [-- --email <email> --first-name <name> ' +
        '--last-name <name> --location <location>]',
    );

  const email = values.email!.trim();
  if (!isEmail(email)) throw new SeedError(`"${email}" is not a valid email.`);

  const locations = Object.values(Location) as string[];
  const location = values.location!.trim();
  if (!locations.includes(location))
    throw new SeedError(
      `Unknown location "${location}". Use one of: ${locations.join(', ')}.`,
    );

  return {
    email,
    firstName: values['first-name']!.trim(),
    lastName: values['last-name']!.trim(),
    location: location as Location,
  };
}

function assertPasswordLength(password: string) {
  if (password.length < MIN_PASSWORD_LENGTH)
    throw new SeedError(
      `The password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    );
}

/** Reads one line from the terminal without echoing what's typed. */
function promptHidden(question: string): Promise<string> {
  const { stdin, stdout } = process;
  return new Promise((resolve, reject) => {
    let input = '';
    const finish = (done: () => void) => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
      done();
    };
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') return finish(() => resolve(input));
        // Ctrl+C / Ctrl+D
        if (char === '\u0003' || char === '\u0004')
          return finish(() => reject(new SeedError('Cancelled.')));
        // Backspace
        if (char === '\u007f' || char === '\b') input = input.slice(0, -1);
        else input += char;
      }
    };

    stdout.write(question);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function askPassword(email: string) {
  const password = await promptHidden(`Password for ${email}: `);
  assertPasswordLength(password);
  if ((await promptHidden('Repeat password: ')) !== password)
    throw new SeedError('The passwords do not match.');
  return password;
}

/**
 * One register per Location. Creates only the missing ones, so existing
 * registers keep their balance and running this again changes nothing.
 */
async function ensureCashRegisters(prisma: PrismaService) {
  const locations = Object.values(Location);
  const existing = await prisma.cashRegister.findMany({
    select: { location: true },
  });
  const have = new Set(existing.map((register) => register.location));
  const missing = locations.filter((location) => !have.has(location));

  if (!missing.length) {
    console.log(
      `✔ Cash registers already exist for all ${locations.length} locations`,
    );
    return;
  }

  await prisma.cashRegister.createMany({
    data: missing.map((location) => ({ location })),
    skipDuplicates: true,
  });
  console.log(`✔ Created cash registers: ${missing.join(', ')}`);
}

async function main() {
  // .env locally; on a server the variables are already in the environment
  try {
    process.loadEnvFile();
  } catch {
    // no .env file — fine
  }

  // check everything that doesn't need the database first
  const args = readArgs();
  const envPassword = process.env.SEED_ADMIN_PASSWORD;
  if (args) {
    if (envPassword !== undefined) assertPasswordLength(envPassword);
    else if (!process.stdin.isTTY)
      throw new SeedError(
        'No terminal to ask for the password in. Run this in an interactive ' +
          'shell, or set SEED_ADMIN_PASSWORD.',
      );
  }

  const prisma = new PrismaService();
  try {
    await ensureCashRegisters(prisma);
    if (!args) return;

    // ✅ only ever the *first* admin: once one exists, accounts go through
    //    the invite flow, and running this twice can't create a duplicate
    const admin = await prisma.user.findFirst({
      where: { role: Role.ADMIN },
      select: { id: true },
    });
    if (admin)
      throw new SeedError(
        `An admin already exists (user #${admin.id}). Create further ` +
          "accounts through the app's invite flow.",
      );

    const taken = await prisma.user.findUnique({
      where: { email: args.email },
      select: { id: true },
    });
    if (taken)
      throw new SeedError(
        `A user with the email ${args.email} already exists.`,
      );

    const password = envPassword ?? (await askPassword(args.email));

    const user = await prisma.user.create({
      data: { ...args, password: await hash(password), role: Role.ADMIN },
      select: { id: true, email: true },
    });
    console.log(
      `✔ Created ADMIN #${user.id} ${user.email} — log in with POST /auth/login`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  if (error instanceof SeedError) console.error(`✖ ${error.message}`);
  else console.error('✖ Seeding failed:', error);
  process.exitCode = 1;
});
