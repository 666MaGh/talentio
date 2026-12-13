// lib/prisma probes the database as soon as it is imported and exits the process
// when none answers. It reuses a client already on globalThis, so this empty one
// skips the probe and makes any accidental query throw.
Object.assign(globalThis, { prisma: {} });
