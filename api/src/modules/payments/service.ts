import { prisma } from "../../db";

const paymentSelect = {
  id: true,
  bookingId: true,
  amount: true,
  externalId: true,
  status: true,
  createdAt: true,
  paidAt: true,
  booking: {
    select: {
      id: true,
      status: true,
      totalPrice: true,
      startTime: true,
      endTime: true,
    },
  },
};

type CreatePaymentInput = {
  bookingId: string;
  userId: string;
};

export async function createPayment({ bookingId, userId }: CreatePaymentInput) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      userId: true,
      totalPrice: true,
      status: true,
    },
  });

  if (!booking) {
    return { ok: false as const, reason: "NOT_FOUND" as const };
  }

  if (booking.userId !== userId) {
    return { ok: false as const, reason: "FORBIDDEN" as const };
  }

  if (booking.status !== "PENDING_PAYMENT") {
    return { ok: false as const, reason: "BOOKING_NOT_PAYABLE" as const };
  }

  const existingPending = await prisma.payment.findFirst({
    where: {
      bookingId: booking.id,
      status: "PENDING",
    },
    select: {
      id: true,
    },
  });

  if (existingPending) {
    return { ok: false as const, reason: "PAYMENT_ALREADY_PENDING" as const };
  }

  const externalId = `PAY-SIM-${crypto.randomUUID()}`;

  const payment = await prisma.payment.create({
    data: {
      bookingId: booking.id,
      amount: booking.totalPrice,
      externalId,
    },
    select: paymentSelect,
  });

  return { ok: true as const, payment };
}

type HandlePaymentWebhook = {
  externalId: string;
  status: "PAID" | "FAILED";
};

export async function handlePaymentWebhook({
  externalId,
  status,
}: HandlePaymentWebhook) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<
      {
        id: string;
        bookingId: string;
        status: "PENDING" | "PAID" | "FAILED";
      }[]
    >`
    SELECT id, "bookingId", status
    FROM payments
    WHERE "externalId" = ${externalId}
    FOR UPDATE
    `;

    const existing = rows[0];

    if (!existing) {
      return { ok: false as const, reason: "NOT_FOUND" as const };
    }

    if (existing.status !== "PENDING") {
      const currentPayment = await tx.payment.findUnique({
        where: { id: existing.id },
        select: paymentSelect,
      });

      if (!currentPayment) {
        return { ok: false as const, reason: "NOT_FOUND" as const };
      }

      return { ok: true as const, payment: currentPayment };
    }

    if (status === "PAID") {
      await tx.booking.update({
        where: { id: existing.bookingId },
        data: { status: "CONFIRMED" },
      });
    }

    const payment = await tx.payment.update({
      where: { id: existing.id },
      data: {
        status,
        paidAt: status === "PAID" ? new Date() : null,
      },
      select: paymentSelect,
    });

    return { ok: true as const, payment };
  });
}
