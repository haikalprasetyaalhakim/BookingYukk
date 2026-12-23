import { Elysia, t } from "elysia";
import { registerUser } from "./service";

export const authRoutes = new Elysia({ prefix: "/auth" })
  .onError(({ code, set }) => {
    if (code === "VALIDATION") {
      set.status = 422;
      return {
        message:
          "Input tidak valid. Pastikan nama minimal 2 karakter, email valid, dan password minimal 8 karakter.",
      };
    }
  })
  .post(
    "/register",
    async ({ body, set }) => {
      const result = await registerUser(body);

      if (!result.ok) {
        if (result.reason === "INVALID_NAME") {
          set.status = 400;
          return { message: "Nama minimal 2 karakter" };
        }

        set.status = 409;
        return { message: "Email sudah terdaftar" };
      }

      set.status = 201;
      return { message: "Akun berhasil dibuat", user: result.user };
    },
    {
      body: t.Object({
        name: t.String({ minLength: 2, maxLength: 100 }),
        email: t.String({ format: "email" }),
        password: t.String({ minLength: 8, maxLength: 100 }),
      }),
    },
  );
