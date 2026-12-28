import Elysia, { t } from "elysia";
import { requireAuth } from "../auth/guard";
import { createPayment, handlePaymentWebhook } from "./service";

export const paymentsRoutes = new Elysia({ prefix: "/payments" })
  .onError(({ code, error, set }) => {
    if (code === "VALIDATION") {
      set.status = 422;
      return { message: "Data pembayaran tidak vlaid" };
    }

    if (code === "UNKNOWN" || code === "INTERNAL_SERVER_ERROR") {
      console.error("PAYMENT_ERROR", error);
      set.status = 500;
      return { message: "Terjadi kesalahan pada server" };
    }
  })
  .post(
    "/",
    async ({ body, cookie, set }) => {
      const auth = await requireAuth(cookie);

      if (!auth.ok) {
        set.status = auth.status;
        return { message: auth.message };
      }

      const result = await createPayment({
        bookingId: body.bookingId,
        userId: auth.user.id,
      });

      if (!result.ok) {
        if (result.reason === "NOT_FOUND") {
          set.status = 404;
          return { message: "Booking tidak ditemukan" };
        }

        if (result.reason === "FORBIDDEN") {
          set.status = 403;
          return {
            message: "Hanya pemilik booking yang dapat membuat pembayaran",
          };
        }

        if (result.reason === "BOOKING_NOT_PAYABLE") {
          set.status = 409;
          return { message: "Booking tidak dalam status menunggu pembayaran" };
        }

        set.status = 409;
        return {
          message: "Booking masih memiliki pembayaran yang sedang menunggu",
        };
      }

      set.status = 201;
      return {
        message: "Tagihan pembayaran berhasil dibuat",
        payment: result.payment,
      };
    },
    {
      body: t.Object({
        bookingId: t.String({ minLength: 2 }),
      }),
    },
  )
  .post(
    "/webhook",
    async ({ body, set }) => {
      const result = await handlePaymentWebhook(body);

      if (!result.ok) {
        set.status = 404;
        return { message: "Pembayaran tidak ditemukan" };
      }

      return {
        message: "Status pembayaran berhasil diperbarui",
        payment: result.payment,
      };
    },
    {
      body: t.Object({
        externalId: t.String({ minLength: 1 }),
        status: t.Union([t.Literal("PAID"), t.Literal("FAILED")]),
      }),
    },
  );
