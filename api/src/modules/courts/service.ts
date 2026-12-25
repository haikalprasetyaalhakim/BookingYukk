import { prisma } from "../../db";

const courtSelect = {
  id: true,
  name: true,
  pricePerHour: true,
  venueId: true,
  createdAt: true,
  venue: {
    select: {
      id: true,
      name: true,
    },
  },
} as const;

function normalizeCourtName(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length >= 2 ? trimmed : null;
}

function isValidPrice(price: number): boolean {
  return Number.isInteger(price) && price > 0;
}

type CreateCourtInput = {
  venueId: string;
  ownerId: string;
  name: string;
  pricePerHour: number;
};

export async function createCourt({
  venueId,
  ownerId,
  name,
  pricePerHour,
}: CreateCourtInput) {
  const venue = await prisma.venues.findUnique({
    where: { id: venueId },
    select: {
      id: true,
      ownerId: true,
    },
  });

  if (!venue) {
    return { ok: false as const, reason: "NOT_FOUND" as const };
  }

  if (venue.ownerId !== ownerId) {
    return { ok: false as const, reason: "FORBIDDEN" as const };
  }

  const trimmedName = normalizeCourtName(name);
  if (!trimmedName) {
    return { ok: false as const, reason: "INVALID_NAME" as const };
  }

  if (!isValidPrice(pricePerHour)) {
    return { ok: false as const, reason: "INVALID_PRICE" as const };
  }

  const court = await prisma.court.create({
    data: {
      name: trimmedName,
      pricePerHour,
      venueId,
    },
    select: courtSelect,
  });

  return { ok: true as const, court };
}

export async function listCourtsByVenue(venueId: string) {
  const venue = await prisma.venues.findUnique({
    where: { id: venueId },
    select: { id: true },
  });

  if (!venue) {
    return null;
  }

  return prisma.court.findMany({
    where: { venueId },
    select: courtSelect,
    orderBy: {
      createdAt: "asc",
    },
  });
}

type UpdateCourtInput = {
  venueId: string;
  courtId: string;
  ownerId: string;
  name?: string;
  pricePerHour?: number;
};

export async function updateCourt({
  venueId,
  courtId,
  ownerId,
  name,
  pricePerHour,
}: UpdateCourtInput) {
  const existing = await prisma.court.findUnique({
    where: { id: courtId },
    select: {
      id: true,
      venueId: true,
      venue: {
        select: {
          ownerId: true,
        },
      },
    },
  });

  if (!existing || existing.venueId !== venueId) {
    return { ok: false as const, reason: "NOT_FOUND" as const };
  }

  if (existing.venue.ownerId !== ownerId) {
    return { ok: false as const, reason: "FORBIDDEN" as const };
  }

  const data: { name?: string; pricePerHour?: number } = {};

  if (name !== undefined) {
    const trimmedName = normalizeCourtName(name);
    if (!trimmedName) {
      return { ok: false as const, reason: "INVALID_NAME" as const };
    }
    data.name = trimmedName;
  }

  if (pricePerHour !== undefined) {
    if (!isValidPrice(pricePerHour)) {
      return { ok: false as const, reason: "INVALID_PRICE" as const };
    }

    data.pricePerHour = pricePerHour;
  }

  const court = await prisma.court.update({
    where: { id: courtId },
    data,
    select: {
      ...courtSelect,
      updatedAt: true,
    },
  });

  return { ok: true as const, court };
}

type CourtAccessReason = "NOT_FOUND" | "FORBIDDEN";

type DeleteCourtResult =
  | { ok: true }
  | { ok: false; reason: CourtAccessReason };

type DeleteCourtInput = {
  courtId: string;
  venueId: string;
  ownerId: string;
};

export async function deleteCourt({
  courtId,
  venueId,
  ownerId,
}: DeleteCourtInput): Promise<DeleteCourtResult> {
  const existing = await prisma.court.findUnique({
    where: { id: courtId },
    select: {
      id: true,
      venueId: true,
      venue: {
        select: {
          ownerId: true,
        },
      },
    },
  });

  if (!existing || existing.venueId !== venueId) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  if (existing.venue.ownerId !== ownerId) {
    return { ok: false, reason: "FORBIDDEN" };
  }

  await prisma.court.delete({
    where: { id: courtId },
  });

  return { ok: true };
}
