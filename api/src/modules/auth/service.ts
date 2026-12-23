import { prisma } from "../../db";
import { randomBytes } from "node:crypto";

type RegisterInput = {
  name: string;
  email: string;
  password: string;
};

export async function registerUser(input: RegisterInput) {
  const name = input.name.trim();

  if (name.length < 2) {
    return { ok: false as const, reason: "INVALID_NAME" as const };
  }

  const email = input.email.trim().toLowerCase();
  const passwordHash = await Bun.password.hash(input.password);

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return { ok: true as const, user };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return { ok: false as const, reason: "EMAIL_ALREADY_EXISTS" as const };
    }

    throw error;
  }
}

type LoginInput = {
  email: string;
  password: string;
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export async function loginUser(input: LoginInput) {
  const email = input.email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    return { ok: false as const, reason: "INVALID_CREDENTIALS" as const };
  }

  const isPasswordValid = await Bun.password.verify(
    input.password,
    user.passwordHash,
  );

  if (!isPasswordValid) {
    return { ok: false as const, reason: "INVALID_CREDENTIALS" as const };
  }

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SEVEN_DAYS_MS);

  await prisma.session.create({
    data: {
      userId: user.id,
      token,
      expiresAt,
    },
  });

  return {
    ok: true as const,
    token,
    expiresAt,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

export async function getUserBySessionToken(token: string) {
  const session = await prisma.session.findUnique({
    where: { token },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
      },
    },
  });

  if (!session || session.expiresAt <= new Date()) {
    return null;
  }

  return session.user;
}

export async function deleteSessionByToken(token: string) {
  await prisma.session.deleteMany({
    where: { token },
  });
}
