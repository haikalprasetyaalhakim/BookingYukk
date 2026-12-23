import { prisma } from "../../db";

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
