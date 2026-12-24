import { prisma } from "../../db";

const venueSelect = {
  id: true,
  name: true,
  city: true,
  pricePerHour: true,
  createdAt: true,
  owner: {
    select: {
      id: true,
      name: true,
    },
  },
} as const;

function normalizedVenueText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length >= 2 ? trimmed : null;
}

function isValidPrice(price: number): boolean {
  return Number.isInteger(price) && price > 0;
}

type CreateVenueInput = {
  name: string;
  city: string;
  pricePerHour: number;
  ownerId: string;
};

export async function createVenue({
  name,
  city,
  ownerId,
  pricePerHour,
}: CreateVenueInput) {
  const trimmedName = normalizedVenueText(name);
  if (!trimmedName) {
    return { ok: false as const, reason: "INVALID_NAME" as const };
  }

  const trimmedCity = normalizedVenueText(city);
  if (!trimmedCity) {
    return { ok: false as const, reason: "INVALID_CITY" as const };
  }

  if (!isValidPrice(pricePerHour)) {
    return { ok: false as const, reason: "INVALID_PRICE" as const };
  }

  const venue = await prisma.venues.create({
    data: {
      name: trimmedName,
      city: trimmedCity,
      pricePerHour,
      ownerId,
    },
    select: venueSelect,
  });

  return { ok: true as const, venue };
}

export async function listVenues(city?: string) {
  const normalizedCity = city?.trim();

  const where = normalizedCity
    ? {
        city: {
          equals: normalizedCity,
          mode: "insensitive" as const,
        },
      }
    : {};

  return prisma.venues.findMany({
    where,
    select: venueSelect,
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function getVenueById(id: string) {
  return prisma.venues.findUnique({
    where: { id },
    select: {
      name: true,
      city: true,
      pricePerHour: true,
      createdAt: true,
      owner: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });
}

type UpdateVenueInput = {
  id: string;
  ownerId: string;
  name?: string;
  city?: string;
  pricePerHour?: number;
};

export async function updateVenue({
  id,
  ownerId,
  city,
  name,
  pricePerHour,
}: UpdateVenueInput) {
  const existing = await prisma.venues.findUnique({
    where: { id },
  });

  if (!existing) {
    return { ok: false as const, reason: "NOT_FOUND" as const };
  }

  if (existing.ownerId !== ownerId) {
    return { ok: false as const, reason: "FORBIDDEN" as const };
  }

  const data: {
    name?: string;
    city?: string;
    pricePerHour?: number;
  } = {};

  if (name !== undefined) {
    const trimmedName = normalizedVenueText(name);
    if (!trimmedName) {
      return { ok: false as const, reason: "INVALID_NAME" as const };
    }
    data.name = trimmedName;
  }

  if (city !== undefined) {
    const trimmedCity = normalizedVenueText(city);
    if (!trimmedCity) {
      return { ok: false as const, reason: "INVALID_CITY" as const };
    }
    data.city = trimmedCity;
  }

  if (pricePerHour !== undefined) {
    if (!isValidPrice(pricePerHour)) {
      return { ok: false as const, reason: "INVALID_PRICE" as const };
    }
    data.pricePerHour = pricePerHour;
  }

  const venue = await prisma.venues.update({
    where: { id },
    data,
    select: { ...venueSelect, updatedAt: true },
  });

  return { ok: true as const, venue };
}

type VenueAccessReason = "NOT_FOUND" | "FORBIDDEN";

type DeleteVenueResult =
  | { ok: true }
  | { ok: false; reason: VenueAccessReason };

type DeleteVenueInput = {
  id: string;
  ownerId: string;
};

export async function deleteVenue({
  id,
  ownerId,
}: DeleteVenueInput): Promise<DeleteVenueResult> {
  const existing = await prisma.venues.findUnique({
    where: { id },
  });

  if (!existing) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  if (existing.ownerId !== ownerId) {
    return { ok: false, reason: "FORBIDDEN" };
  }

  await prisma.venues.delete({
    where: { id },
  });

  return { ok: true };
}
