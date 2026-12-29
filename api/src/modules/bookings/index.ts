import { Elysia, t } from "elysia";
import { requireAuth } from "../auth/guard";
import { cancelBooking, createBooking, listMyBookigs } from "./service";

export const bookingsRoutes = new Elysia({ prefix: "/bookings" })
  .onError(({ code, error, set }) => {
    if (code === "VALIDATION") {
      set.status = 422;
      return {
        message:
          "Input tidak valid. Pastikan courtId, startTime, dan endTime diisi.",
      };
    }

    if (code === "UNKNOWN" || code === "INTERNAL_SERVER_ERROR") {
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

      const result = await createBooking({
        ...body,
        userId: auth.user.id,
      });

      if (!result.ok) {
        if (result.reason === "NOT_FOUND") {
          set.status = 404;
          return { message: "Lapangan tidak ditemukan" };
        }

        if (result.reason === "SLOT_TAKEN") {
          set.status = 409;
          return { message: "Jadwal lapangan sudah dibooking" };
        }

        set.status = 400;
        if (result.reason === "INVALID_TIME") {
          return { message: "Format waktu mulai atau selesai tidak valid" };
        }

        if (result.reason === "NOT_WHOLE_HOUR") {
          return {
            message: "Waktu mulai dan selesai harus jam bulat (menit 00)",
          };
        }

        if (result.reason === "INVALID_TIME_RANGE") {
          return { message: "Waktu selesai harus setelah waktu mulai" };
        }

        return { message: "Waktu mulai tidak boleh di masa lalu" };
      }

      set.status = 201;
      return {
        message: "Booking berhasil dibuat",
        booking: result.booking,
      };
    },
    {
      body: t.Object({
        courtId: t.String({ minLength: 1 }),
        startTime: t.String({ minLength: 1 }),
        endTime: t.String({ minLength: 1 }),
      }),
    },
  )
  .get("/me", async ({ cookie, set }) => {
    const auth = await requireAuth(cookie);

    if (!auth.ok) {
      set.status = auth.status;
      return { message: auth.message };
    }

    const bookings = await listMyBookigs(auth.user.id);

    return { bookings };
  })
  .post(
    "/:id/cancel",
    async ({ params, cookie, set }) => {
      const auth = await requireAuth(cookie);

      if (!auth.ok) {
        set.status = auth.status;
        return { message: auth.message };
      }

      const result = await cancelBooking({
        bookingId: params.id,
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
            message: "Hanya pemilik booking yang dapat membatalkan pesanan",
          };
        }
        if (result.reason === "ALREADY_CANCELLED") {
          set.status = 409;
          return { message: "Booking sudah dibatalkan" };
        }

        set.status = 400;
        return { message: "Booking yang sudah dimulai tidak dapat dibatalkan" };
      }

      return {
        message: "Booking berhasil dibatalkan",
        booking: result.booking,
      };
    },
    {
      params: t.Object({
        id: t.String({ minLength: 1 }),
      }),
    },
  );
