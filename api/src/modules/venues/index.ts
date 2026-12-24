import { Elysia, t } from "elysia";
import { requireAuth } from "../auth/guard";
import {
  createVenue,
  deleteVenue,
  getVenueById,
  listVenues,
  updateVenue,
} from "./service";

export const venuesRoutes = new Elysia({ prefix: "/venues" })
  .onError(({ error, code, set }) => {
    if (code === "VALIDATION") {
      set.status = 422;
      return {
        message:
          "Input tidak valid. Pastikan nama & kota minimal 2 karakter, serta harga berupa angka.",
      };
    }

    if (code === "UNKNOWN" || code === "INTERNAL_SERVER_ERROR") {
      console.error("VENUES_ERROR", error);
      set.status = 500;
      return {
        message: "Terjadi kesalahan pada server",
      };
    }
  })
  .post(
    "/",
    async ({ body, set, cookie }) => {
      const auth = await requireAuth(cookie);

      if (!auth.ok) {
        set.status = auth.status;
        return { message: auth.message };
      }

      if (auth.user.role !== "VENDOR") {
        set.status = 403;
        return { message: "Hanya vendor yang dapat menambahkan venue" };
      }

      const result = await createVenue({
        name: body.name,
        city: body.city,
        pricePerHour: body.pricePerHour,
        ownerId: auth.user.id,
      });

      if (!result.ok) {
        set.status = 400;

        if (result.reason === "INVALID_NAME") {
          return { message: "Name venue minimal 2 karakter" };
        }

        if (result.reason === "INVALID_CITY") {
          return { message: "Nama kota minimal 2 karakter" };
        }

        return { message: "Harga per jam harus bilangan lebih dari 0" };
      }

      set.status = 201;
      return {
        message: "Venue berhasil ditambahkan",
        venue: result.venue,
      };
    },
    {
      body: t.Object({
        name: t.String({ minLength: 2, maxLength: 100 }),
        city: t.String({ minLength: 2, maxLength: 100 }),
        pricePerHour: t.Integer({ minimum: 1 }),
      }),
    },
  )
  .get(
    "/",
    async ({ query }) => {
      const venues = await listVenues(query.city);
      return { venues };
    },
    {
      query: t.Object({
        city: t.Optional(t.String()),
      }),
    },
  )
  .get(
    "/:id",
    async ({ params, set }) => {
      const venue = await getVenueById(params.id);

      if (!venue) {
        set.status = 404;
        return { message: "Venue tidak ditemukan" };
      }

      return { venue };
    },
    {
      params: t.Object({
        id: t.String({ minLength: 1 }),
      }),
    },
  )
  .patch(
    "/:id",
    async ({ params, body, cookie, set }) => {
      const auth = await requireAuth(cookie);

      if (!auth.ok) {
        set.status = auth.status;
        return { message: auth.message };
      }

      if (auth.user.role !== "VENDOR") {
        set.status = 403;
        return { message: "Hanya vendor yang dapat mengubah venue" };
      }

      const result = await updateVenue({
        id: params.id,
        ownerId: auth.user.id,
        ...body,
      });

      if (!result.ok) {
        if (result.reason === "NOT_FOUND") {
          set.status = 404;
          return { message: "Venue tidak ditemukan" };
        }

        if (result.reason === "FORBIDDEN") {
          set.status = 403;
          return {
            message: "Hanya pemilik venue yang dapat mengubah data ini",
          };
        }

        set.status = 400;
        if (result.reason === "INVALID_NAME") {
          return { message: "Name venue minimal 2 karakter" };
        }

        if (result.reason === "INVALID_CITY") {
          return { message: "Nama kota minimal 2 karakter" };
        }

        return { message: "Harga per jam harus bilangan bulat lebih dari 0" };
      }

      return {
        message: "Venue berhasil diperbarui",
        venue: result.venue,
      };
    },
    {
      params: t.Object({
        id: t.String({ minLength: 1 }),
      }),
      body: t.Object({
        name: t.Optional(t.String({ minLength: 2, maxLength: 100 })),
        city: t.Optional(t.String({ minLength: 2, maxLength: 100 })),
        pricePerHour: t.Optional(t.Integer({ minimum: 1 })),
      }),
    },
  )
  .delete(
    "/:id",
    async ({ params, cookie, set }) => {
      const auth = await requireAuth(cookie);

      if (!auth.ok) {
        set.status = auth.status;
        return { message: auth.message };
      }

      if (auth.user.role !== "VENDOR") {
        set.status = 403;
        return { message: "Hanya vendor yang dapat menghapus venue" };
      }

      const result = await deleteVenue({
        id: params.id,
        ownerId: auth.user.id,
      });

      if (!result.ok) {
        if (result.reason === "NOT_FOUND") {
          set.status = 404;
          return { message: "Venue tidak ditemukan" };
        }

        set.status = 403;
        return { message: "Hanya pemilik venue yang dapat menghapus data ini" };
      }

      return { message: "Venue berhasil dihapus" };
    },
    {
      params: t.Object({
        id: t.String({ minLength: 1 }),
      }),
    },
  );
