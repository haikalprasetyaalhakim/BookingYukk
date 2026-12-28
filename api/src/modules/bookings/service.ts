import { prisma } from "../../db";

const MS_PER_HOUR = 60 * 60 * 1000;

const bookingSelect = {
  id: true,
  startTime: true,
  endTime: true,
  totalPrice: true,
  status: true,
  createdAt: true,
  court: {
    select: {
      id: true,
      name: true,
      pricePerHour: true,
      venue: {
        select: {
          id: true,
          name: true,
          city: true,
        },
      },
    },
  },
} as const;

function parseISODate(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isWholeHour(date: Date): boolean {
  return (
    date.getUTCMinutes() === 0 &&
    date.getUTCSeconds() === 0 &&
    date.getUTCMilliseconds() === 0
  );
}

type CreateBookingInput = {
  userId: string;
  courtId: string;
  startTime: string;
  endTime: string;
};

export async function createBooking({
  userId,
  courtId,
  startTime,
  endTime,
}: CreateBookingInput) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string; pricePerHour: number }[]>`
      SELECT id, "pricePerHour"
      from courts
      WHERE id = ${courtId}
      FOR UPDATE
    `;

    const court = rows[0];

    if (!court) {
      return { ok: false as const, reason: "NOT_FOUND" as const };
    }

    const start = parseISODate(startTime);
    const end = parseISODate(endTime);

    if (!start || !end) {
      return { ok: false as const, reason: "INVALID_TIME" as const };
    }

    if (!isWholeHour(start) || !isWholeHour(end)) {
      return { ok: false as const, reason: "NOT_WHOLE_HOUR" as const };
    }

    if (end <= start) {
      return { ok: false as const, reason: "INVALID_TIME_RANGE" as const };
    }

    if (start <= new Date()) {
      return { ok: false as const, reason: "PAST_TIME" as const };
    }

    const conflict = await tx.booking.findFirst({
      where: {
        courtId: court.id,
        status: {
          in: ["PENDING_PAYMENT", "CONFIRMED"],
        },
        startTime: { lt: end },
        endTime: { gt: start },
      },
      select: {
        id: true,
      },
    });

    if (conflict) {
      return { ok: false as const, reason: "SLOT_TAKEN" as const };
    }

    const durationHours = (end.getTime() - start.getTime()) / MS_PER_HOUR;
    const totalPrice = durationHours * court.pricePerHour;

    const booking = await tx.booking.create({
      data: {
        userId,
        courtId: court.id,
        startTime: start,
        endTime: end,
        totalPrice,
      },
      select: bookingSelect,
    });

    return { ok: true as const, booking };
  });
}

export async function listMyBookigs(userId: string) {
  return prisma.booking.findMany({
    where: { userId },
    select: bookingSelect,
    orderBy: {
      createdAt: "desc",
    },
  });
}

type CancelBookingInput = {
  bookingId: string;
  userId: string;
};

export async function cancelBooking({ bookingId, userId }: CancelBookingInput) {
  const existing = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      userId: true,
      status: true,
      startTime: true,
    },
  });

  if (!existing) {
    return { ok: false as const, reason: "NOT_FOUND" as const };
  }

  if (existing.userId !== userId) {
    return { ok: false as const, reason: "FORBIDDEN" as const };
  }

  if (existing.status === "CANCELLED") {
    return { ok: false as const, reason: "ALREADY_CANCELLED" as const };
  }

  if (existing.startTime <= new Date()) {
    return { ok: false as const, reason: "ALREADY_STARTED" as const };
  }

  const booking = await prisma.booking.update({
    where: { id: bookingId },
    data: { status: "CANCELLED" },
    select: {
      ...bookingSelect,
      updatedAt: true,
    },
  });

  return { ok: true as const, booking };
}
