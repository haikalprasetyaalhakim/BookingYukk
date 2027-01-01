import { prisma } from "../../db";

const paymentSelect = {
  id: true,
  bookingId: true,
  amount: true,
  externalId: true,
  status: true,
  createdAt: true,
  paidAt: true,
  paymentUrl: true,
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
    select: paymentSelect,
  });

  if (existingPending) {
    return {
      ok: true as const,
      payment: existingPending,
      reused: true as const,
    };
  }

  const externalId = `PAY-${crypto.randomUUID()}`;

  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  const encodedKey = Buffer.from(`${serverKey}`).toString("base64");

  const res = await fetch(
    "https://app.sandbox.midtrans.com/snap/v1/transactions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Basic ${encodedKey}`,
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: externalId,
          gross_amount: booking.totalPrice,
        },
      }),
    },
  );

  const midtransData = (await res.json()) as {
    token: string;
    redirect_url: string;
  };

  const payment = await prisma.payment.create({
    data: {
      bookingId: booking.id,
      amount: booking.totalPrice,
      externalId,
      paymentUrl: midtransData.redirect_url,
    },
    select: paymentSelect,
  });

  return { ok: true as const, payment, reused: false as const };
}

export async function updatePaymentStatusByExternalId(
  externalId: string,
  gross_amount: string,
  targetStatus: "PAID" | "FAILED",
) {
  return prisma.$transaction(async (tx) => {
    const lockedRows = await tx.$queryRaw<Array<{ id: string }>>`
  SELECT id
  FROM payments
  WHERE "externalId" = ${externalId}
  FOR UPDATE
  `;

    const lockedRow = lockedRows[0];
    if (!lockedRow) {
      return { ok: false as const, reason: "NOT_FOUND" as const };
    }

    const existing = await tx.payment.findUnique({
      where: { id: lockedRow.id },
      select: paymentSelect,
    });

    if (!existing) {
      return { ok: false as const, reason: "NOT_FOUND" as const };
    }

    if (existing.status !== "PENDING") {
      return {
        ok: true as const,
        payment: existing,
        alreadyProcessed: true as const,
      };
    }

    const paidAmount = Number(gross_amount);
    if (!Number.isFinite(paidAmount) || paidAmount !== existing.amount) {
      return { ok: false as const, reason: "AMOUNT_MISMATCH" as const };
    }

    await tx.booking.update({
      where: { id: existing.bookingId },
      data: { status: targetStatus === "PAID" ? "CONFIRMED" : "CANCELLED" },
    });

    const payment = await tx.payment.update({
      where: { id: existing.id },
      data:
        targetStatus === "PAID"
          ? { status: "PAID", paidAt: new Date() }
          : { status: "FAILED" },
      select: paymentSelect,
    });

    return { ok: true as const, payment, alreadyProcessed: false as const };
  });
}
