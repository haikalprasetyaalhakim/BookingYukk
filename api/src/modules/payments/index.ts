import Elysia, { t } from "elysia";
import { createHash } from "node:crypto";
import { requireAuth } from "../auth/guard";
import { createPayment, updatePaymentStatusByExternalId } from "./service";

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

        set.status = 409;
        return {
          message: "Booking masih memiliki pembayaran yang sedang menunggu",
        };
      }

      if (result.reused) {
        set.status = 200;
        return {
          message: "Melanjutkan pembayaran yang sedang menunggu",
          payment: result.payment,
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
    "/midtrans/webhook",
    async ({ body, set }) => {
      const signatureServerKey = process.env.MIDTRANS_SIGNATURE_SERVER_KEY;
      if (!signatureServerKey) {
        set.status = 500;
        return { message: "Konfigurasi payment gateway belum lengkap" };
      }

      const expectedSignature = createHash("sha512")
        .update(
          `${body.order_id}${body.status_code}${body.gross_amount}${signatureServerKey}`,
        )
        .digest("hex");

      if (body.signature_key !== expectedSignature) {
        set.status = 403;
        return { message: "Signature tidak valid" };
      }

      let targetStatus: "PAID" | "FAILED" | null = null;

      if (body.transaction_status === "settlement") {
        targetStatus = "PAID";
      } else if (
        body.transaction_status === "expire" ||
        body.transaction_status === "deny" ||
        body.transaction_status === "cancel"
      ) {
        targetStatus = "FAILED";
      }

      if (!targetStatus) {
        return { message: "Status diabaikan" };
      }

      const result = await updatePaymentStatusByExternalId(
        body.order_id,
        body.gross_amount,
        targetStatus,
      );

      if (!result.ok) {
        if (result.reason === "AMOUNT_MISMATCH") {
          set.status = 400;
          return { message: "Nominal pembayaran tidak sesuai" };
        }

        set.status = 404;
        return { message: "Pembayaran tidak ditemukan" };
      }

      if (result.alreadyProcessed) {
        return {
          message: "Pembyaran sudah pernah diproses",
          payment: result.payment,
        };
      }

      return {
        message: "Status pembayaran berhasil diperbarui",
        payment: result.payment,
      };
    },
    {
      body: t.Object({
        order_id: t.String({ minLength: 1 }),
        status_code: t.String({ minLength: 1 }),
        gross_amount: t.String({ minLength: 1 }),
        transaction_status: t.String({ minLength: 1 }),
        signature_key: t.String({ minLength: 1 }),
      }),
    },
  );
