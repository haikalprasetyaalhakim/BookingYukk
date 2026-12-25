import { Elysia, t } from "elysia";
import { requireVendor } from "../auth/guard";
import {
  createCourt,
  deleteCourt,
  listCourtsByVenue,
  updateCourt,
} from "./service";

export const courtsRoutes = new Elysia({ prefix: "/venues" })
  .onError(({ code, error, set }) => {
    if (code === "VALIDATION") {
      set.status = 422;
      return {
        message:
          "Input tidak valid. Pastikan nama lapangan minimal 2 karakter dan harga berupa bilangan bulat lebih dari 0.",
      };
    }

    if (code === "UNKNOWN" || code === "INTERNAL_SERVER_ERROR") {
      console.error("COURTS_ERROR", error);
      set.status = 500;
      return {
        message: "Terjadi kesalahan pada server",
      };
    }
  })
  .post(
    "/:id/courts",
    async ({ params, body, cookie, set }) => {
      const auth = await requireVendor(
        cookie,
        "Hanya vendor yang dapat menambahkan lapangan",
      );

      if (!auth.ok) {
        set.status = auth.status;
        return { message: auth.message };
      }

      const result = await createCourt({
        ...body,
        ownerId: auth.user.id,
        venueId: params.id,
      });

      if (!result.ok) {
        if (result.reason === "NOT_FOUND") {
          set.status = 404;
          return { message: "Venue tidak ditemukan" };
        }

        if (result.reason === "FORBIDDEN") {
          set.status = 403;
          return {
            message: "Hanya pemilik venue yang dapat menambahkan lapangan",
          };
        }

        set.status = 400;
        if (result.reason === "INVALID_NAME") {
          return { message: "Nama lapangan minimal 2 karakter" };
        }

        return { message: "Harga per jam harus bilangan bulat lebih dari 0" };
      }

      set.status = 201;
      return {
        message: "Lapangan berhasil ditambahkan",
        court: result.court,
      };
    },
    {
      params: t.Object({
        id: t.String({ minLength: 1 }),
      }),
      body: t.Object({
        name: t.String({ minLength: 2, maxLength: 100 }),
        pricePerHour: t.Integer({ minimum: 1 }),
      }),
    },
  )
  .get(
    "/:id/courts",
    async ({ params, set }) => {
      const courts = await listCourtsByVenue(params.id);

      if (!courts) {
        set.status = 404;
        return { message: "Venue tidak ditemukan" };
      }

      return { courts };
    },
    {
      params: t.Object({
        id: t.String({ minLength: 1 }),
      }),
    },
  )
  .patch(
    "/:id/courts/:courtId",
    async ({ params, body, cookie, set }) => {
      const auth = await requireVendor(
        cookie,
        "Hanya vendor yang dapat mengubah lapangan",
      );

      if (!auth.ok) {
        set.status = auth.status;
        return { message: auth.message };
      }

      const result = await updateCourt({
        ...body,
        courtId: params.courtId,
        venueId: params.id,
        ownerId: auth.user.id,
      });

      if (!result.ok) {
        if (result.reason === "NOT_FOUND") {
          set.status = 404;
          return { message: "Lapangan tidak ditemukan" };
        }

        if (result.reason === "FORBIDDEN") {
          set.status = 403;
          return {
            message: "Hanya pemilik venue yang dapat mengubah lapangan",
          };
        }

        set.status = 400;
        if (result.reason === "INVALID_NAME") {
          return { message: "Nama lapangan minimal 2 karakter" };
        }

        return { message: "Harga per jam harus bilangan bulat lebih dari 0" };
      }

      return {
        message: "Lapangan berhasil diperbarui",
        court: result.court,
      };
    },
    {
      params: t.Object({
        id: t.String({ minLength: 1 }),
        courtId: t.String({ minLength: 1 }),
      }),
      body: t.Object({
        name: t.Optional(t.String({ minLength: 2, maxLength: 100 })),
        pricePerHour: t.Optional(t.Integer({ minimum: 1 })),
      }),
    },
  )
  .delete(
    "/:id/courts/:courtId",
    async ({ params, cookie, set }) => {
      const auth = await requireVendor(
        cookie,
        "Hanya vendor yang dapat menghapus lapangan",
      );

      if (!auth.ok) {
        set.status = auth.status;
        return { message: auth.message };
      }

      const result = await deleteCourt({
        venueId: params.id,
        courtId: params.courtId,
        ownerId: auth.user.id,
      });

      if (!result.ok) {
        if (result.reason === "NOT_FOUND") {
          set.status = 404;
          return { message: "Lapangan tidak ditemukan" };
        }

        set.status = 403;
        return {
          message: "Hanya pemilik venue yang dapat menghapus lapangan",
        };
      }

      return { message: "Lapangan berhasil dihapus" };
    },
    {
      params: t.Object({
        id: t.String({ minLength: 1 }),
        courtId: t.String({ minLength: 1 }),
      }),
    },
  );
