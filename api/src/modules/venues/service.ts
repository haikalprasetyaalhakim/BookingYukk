import { prisma } from "../../db";

type CreateVenueInput = {
  name: string;
  city: string;
  pricePerHour: number;
  ownerId: string;
};

export async function createVenue(input: CreateVenueInput) {
  const name = input.name.trim();
  const city = input.city.trim();

  if (name.length < 2) {
    return { ok: false as const, reason: "INVALID_NAME" as const };
  }

  if (city.length < 2) {
    return { ok: false as const, reason: "INVALID_CITY" as const };
  }

  if (!Number.isInteger(input.pricePerHour) || input.pricePerHour <= 0) {
    return { ok: false as const, reason: "INVALID_PRICE" as const };
  }

  const venue = await prisma.venues.create({
    data: {
      name,
      city,
      pricePerHour: input.pricePerHour,
      ownerId: input.ownerId,
    },
    select: {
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
    },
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
    select: {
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
    },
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

export async function updateVenue(input: UpdateVenueInput) {
  const existing = await prisma.venues.findUnique({
    where: { id: input.id },
  });

  if (!existing) {
    return { ok: false as const, reason: "NOT_FOUND" as const };
  }

  if (existing.ownerId !== input.ownerId) {
    return { ok: false as const, reason: "FORBIDDEN" as const };
  }

  const data: {
    name?: string;
    city?: string;
    pricePerHour?: number;
  } = {};

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (name.length < 2) {
      return { ok: false as const, reason: "INVALID_NAME" as const };
    }
    data.name = name;
  }

  if (input.city !== undefined) {
    const city = input.city.trim();
    if (city.length < 2) {
      return { ok: false as const, reason: "INVALID_CITY" as const };
    }
    data.city = city;
  }

  if (input.pricePerHour !== undefined) {
    const pricePerHour = input.pricePerHour;
    if (!Number.isInteger(pricePerHour) || input.pricePerHour <= 0) {
      return { ok: false as const, reason: "INVALID_PRICE" as const };
    }
    data.pricePerHour = pricePerHour;
  }

  const venue = await prisma.venues.update({
    where: { id: input.id },
    data,
    select: {
      id: true,
      name: true,
      city: true,
      pricePerHour: true,
      createdAt: true,
      updatedAt: true,
      owner: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  return { ok: true as const, venue };
}

type DeleteVenueInput = {
  id: string;
  ownerId: string;
};

export async function deleteVenue(input: DeleteVenueInput) {
  const existing = await prisma.venues.findUnique({
    where: { id: input.id },
  });

  if (!existing) {
    return { ok: false as const, reason: "NOT_FOUND" as const };
  }

  if (existing.ownerId !== input.ownerId) {
    return { ok: false as const, reason: "FORBIDDEN" as const };
  }

  await prisma.venues.delete({
    where: { id: input.id },
  });

  return { ok: true as const };
}
